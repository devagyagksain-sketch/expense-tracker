from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import Expense, RecurringExpense, User
from schemas import RecurringExpenseCreate, RecurringExpenseResponse


router = APIRouter(
    prefix="/recurring",
    tags=["Recurring Expenses"]
)


def sync_recurring_expenses(user_id: int, db: Session) -> None:
    today = date.today()
    current_month = today.strftime("%Y-%m")

    stmt = select(RecurringExpense).where(
        RecurringExpense.user_id == user_id,
        RecurringExpense.is_active.is_(True),
        RecurringExpense.day_of_month <= today.day
    )

    recurring_rules = db.scalars(stmt).all()
    added_expense = False

    for bill in recurring_rules:
        if bill.last_logged_month != current_month:
            db.add(
                Expense(
                    user_id=user_id,
                    amount=bill.amount,
                    category=bill.category,
                    payment_method=bill.payment_method,
                    description=bill.description,
                    expense_date=date(
                        today.year,
                        today.month,
                        bill.day_of_month
                    )
                )
            )
            bill.last_logged_month = current_month
            added_expense = True

    if added_expense:
        db.commit()


@router.post(
    "/",
    status_code=201,
    response_model=RecurringExpenseResponse
)
def create_recurring_expense(
    recurring_data: RecurringExpenseCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    new_rule = RecurringExpense(
        user_id=current_user.id,
        amount=recurring_data.amount,
        category=recurring_data.category.strip().lower(),
        payment_method=recurring_data.payment_method,
        description=recurring_data.description,
        day_of_month=recurring_data.day_of_month
    )

    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)
    return new_rule


@router.get(
    "/",
    response_model=list[RecurringExpenseResponse]
)
def list_recurring_expenses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    stmt = select(RecurringExpense).where(
        RecurringExpense.user_id == current_user.id
    )

    return db.scalars(stmt).all()


@router.patch(
    "/{recurring_id}/toggle",
    response_model=RecurringExpenseResponse
)
def toggle_recurring_expense(
    recurring_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    rule = db.scalar(
        select(RecurringExpense).where(
            RecurringExpense.id == recurring_id,
            RecurringExpense.user_id == current_user.id
        )
    )

    if rule is None:
        raise HTTPException(
            status_code=404,
            detail="Recurring expense not found"
        )

    rule.is_active = not rule.is_active

    db.commit()
    db.refresh(rule)
    return rule