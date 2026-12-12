import csv
import io
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import extract, func, select
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import Expense, User
from recurring import sync_recurring_expenses
from schemas import (
    ExpenseCreate,
    ExpenseCreateResponse,
    ExpenseResponse,
    ExpenseUpdate,
    MonthlyAnalyticsResponse,
)


router = APIRouter(
    prefix="/expenses",
    tags=["Expenses"]
)


@router.post(
    "/",
    status_code=201,
    response_model=ExpenseCreateResponse
)
def create_expense(
    expense_data: ExpenseCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    new_expense = Expense(
        user_id=current_user.id,
        amount=expense_data.amount,
        category=expense_data.category.strip().lower(),
        payment_method=expense_data.payment_method,
        description=expense_data.description,
        expense_date=expense_data.expense_date
    )

    db.add(new_expense)
    db.commit()
    db.refresh(new_expense)

    monthly_spent = db.scalar(
        select(func.sum(Expense.amount)).where(
            Expense.user_id == current_user.id,
            extract("year", Expense.expense_date)
            == new_expense.expense_date.year,
            extract("month", Expense.expense_date)
            == new_expense.expense_date.month
        )
    ) or Decimal("0")

    budget_exceeded = (
        current_user.monthly_limit is not None
        and monthly_spent > current_user.monthly_limit
    )

    alert_message = (
        "You have exceeded your monthly budget."
        if budget_exceeded
        else None
    )

    return {
        "expense": new_expense,
        "monthly_spent": monthly_spent,
        "monthly_limit": current_user.monthly_limit,
        "budget_exceeded": budget_exceeded,
        "alert_message": alert_message
    }


@router.get("/", response_model=list[ExpenseResponse])
def list_expenses(
    category: str | None = None,
    payment_method: str | None = None,
    month: int | None = None,
    year: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    sync_recurring_expenses(current_user.id, db)

    stmt = select(Expense).where(Expense.user_id == current_user.id)
    ##--the stmt -> Prepare a query to select expenses belonging to the logged-in user

    if category is not None:
        stmt = stmt.where(
            Expense.category == category.strip().lower()
        )

    if payment_method is not None:
        stmt = stmt.where(
            Expense.payment_method == payment_method
        )

    if month is not None:
        stmt = stmt.where(
            extract("month", Expense.expense_date) == month
        )

    if year is not None:
        stmt = stmt.where(
            extract("year", Expense.expense_date) == year
        )

    stmt = stmt.order_by(
        Expense.expense_date.desc(),
        Expense.id.desc()
    ) ###--just ordering the expenses with the user id

    return db.scalars(stmt).all()


@router.patch("/{expense_id}", response_model=ExpenseResponse)
def update_expense(
    expense_id: int,
    expense_data: ExpenseUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    expense = db.scalar(
        select(Expense).where(
            Expense.id == expense_id,
            Expense.user_id == current_user.id
        )
    )

    if expense is None:
        raise HTTPException(
            status_code=404,
            detail="Expense not found"
        )

    update_data = expense_data.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        if value is None and field != "description":
            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be null"
            )

        if field == "category":
            value = value.strip().lower()
            if not value:
                raise HTTPException(
                    status_code=422,
                    detail="category cannot be empty"
                )

        setattr(expense, field, value)

    db.commit()
    db.refresh(expense)
    return expense


@router.delete("/{expense_id}", status_code=204)
def delete_expense(
    expense_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    expense = db.scalar(
        select(Expense).where(
            Expense.id == expense_id,
            Expense.user_id == current_user.id
        )
    )

    if expense is None:
        raise HTTPException(
            status_code=404,
            detail="Expense not found"
        )

    db.delete(expense)
    db.commit()
    return None


@router.get(
    "/analytics/summary",
    response_model=MonthlyAnalyticsResponse
)
def monthly_analytics(
    year: int = Query(default=date.today().year, ge=2000, le=2100),
    month: int = Query(default=date.today().month, ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    total_spent = db.scalar(
        select(func.sum(Expense.amount)).where(
            Expense.user_id == current_user.id,
            extract("year", Expense.expense_date) == year,
            extract("month", Expense.expense_date) == month
        )
    ) or Decimal("0")

    category_rows = db.execute(
        select(
            Expense.category,
            func.sum(Expense.amount).label("total"),
            func.count(Expense.id).label("count")
        )
        .where(
            Expense.user_id == current_user.id,
            extract("year", Expense.expense_date) == year,
            extract("month", Expense.expense_date) == month
        )
        .group_by(Expense.category)
        .order_by(func.sum(Expense.amount).desc())
    ).mappings().all()

    by_category = [
        {
            "category": row["category"],
            "total": row["total"],
            "count": row["count"]
        }
        for row in category_rows
    ]

    payment_rows = db.execute(
        select(
            Expense.payment_method,
            func.sum(Expense.amount).label("total"),
            func.count(Expense.id).label("count")
        )
        .where(
            Expense.user_id == current_user.id,
            extract("year", Expense.expense_date) == year,
            extract("month", Expense.expense_date) == month
        )
        .group_by(Expense.payment_method)
        .order_by(func.sum(Expense.amount).desc())
    ).mappings().all()

    by_payment_method = [
        {
            "payment_method": row["payment_method"],
            "total": row["total"],
            "count": row["count"]
        }
        for row in payment_rows
    ]

    if current_user.monthly_limit is not None:
        remaining_budget = current_user.monthly_limit - total_spent
        budget_used_percent = round(
            float((total_spent / current_user.monthly_limit) * 100),
            2
        )
    else:
        remaining_budget = None
        budget_used_percent = None

    return {
        "year": year,
        "month": month,
        "total_spent": total_spent,
        "monthly_limit": current_user.monthly_limit,
        "remaining_budget": remaining_budget,
        "budget_used_percent": budget_used_percent,
        "by_category": by_category,
        "by_payment_method": by_payment_method
    }


@router.get("/export/csv")
def export_expenses_csv(
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2000, le=2100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    stmt = select(Expense).where(
        Expense.user_id == current_user.id
    )

    if month is not None:
        stmt = stmt.where(
            extract("month", Expense.expense_date) == month
        )

    if year is not None:
        stmt = stmt.where(
            extract("year", Expense.expense_date) == year
        )

    stmt = stmt.order_by(
        Expense.expense_date.asc(),
        Expense.id.asc()
    )

    expenses = db.scalars(stmt).all()

    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow([
        "id",
        "expense_date",
        "category",
        "payment_method",
        "amount",
        "description"
    ])

    for expense in expenses:
        writer.writerow([
            expense.id,
            expense.expense_date,
            expense.category,
            expense.payment_method,
            expense.amount,
            expense.description
        ])

    output.seek(0)

    if year is not None and month is not None:
        filename = f"expenses_{year}_{month:02d}.csv"
    elif year is not None:
        filename = f"expenses_{year}.csv"
    elif month is not None:
        filename = f"expenses_month_{month:02d}.csv"
    else:
        filename = "expenses_all.csv"

    return StreamingResponse(
        output,
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )