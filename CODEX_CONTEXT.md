# Expense Tracker project context

## Workspace
- Project folder: `/Users/devagyasain/Documents/expense-tracker`
- This is the user's active Expense Tracker & Splitwise API folder and should be treated as the source of truth.
- The user is learning backend development as a first-timer and wants an incremental teaching style: explain one small piece, let them implement it, then review their attempt. Be more elaborative when a concept is new. Preserve their comments when suggesting code edits.

## Progress
- Block 1 (auth endpoints) is complete. The user wired `auth.router` into `main.py`; Swagger showed `/auth/register`, `/auth/login`, `/auth/me`, and `/auth/budget`.
- Current task: Block 2, Part A.
  1. Add an `Expense` SQLAlchemy model and `User.expenses` / `Expense.user` relationships in `models.py`.
  2. Add `ExpenseCreate`, `ExpenseUpdate`, `ExpenseResponse`, and `ExpenseCreateResponse` schemas in `schemas.py`.
- Continue with `models.py` first, one concept/step at a time; do not silently rewrite the user's files.

## Current code context
- `models.py` currently has a SQLAlchemy 2.0 typed `User` model with `Mapped` and `mapped_column`:
  `id`, `name`, `email`, `hashed_password`, nullable `monthly_limit`, and `created_at`.
- Current model imports include `datetime`, `Decimal`, SQLAlchemy `String`, `Numeric`, `DateTime`, `func`, `Mapped`, `mapped_column`, and `Base` from `database`.
- `schemas.py` currently has `UserCreate`, `UserResponse`, `Token`, and `BudgetUpdate`. It imports Pydantic `BaseModel`, `Field`, `field_validator`, `EmailStr`, `computed_field`, `ConfigDict`; `Decimal`; and `datetime`, `timedelta`, `timezone`.
- Project folder is not a Git repository (at last inspection).
