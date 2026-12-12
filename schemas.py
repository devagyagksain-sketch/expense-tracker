from pydantic import BaseModel,Field,field_validator,EmailStr,computed_field,ConfigDict
from decimal import Decimal
from datetime import date,datetime , timedelta , timezone
from typing import Literal

##--1.UserCreate(request body for signup)
class UserCreate(BaseModel):
    name : str=Field(...,min_length=2,max_length=100)
    password : str=Field(...,min_length=6,max_length=100)
    email : EmailStr
    monthly_limit : Decimal | None = Field(None,gt=0)

##--2.UserResponse(response body for backend to answer the request of signup)
class UserResponse(BaseModel):
    id            : int
    name          : str 
    email         : EmailStr
    monthly_limit : Decimal | None
    created_at    : datetime
    model_config = ConfigDict(from_attributes=True) 
    ### ConfigDict(from_attributes=True) means it tells pydantic to read the object data 
    ### it tells the pydantic to develop a schema in order to read object's data instead of 
    ### dictionary

##--3.Token ->Response body for login
class Token(BaseModel):
    access_token : str 
    token_type   : str = "bearer" 

##--4.BudgetUpdate -> Setting up a new Budget
class BudgetUpdate(BaseModel):
    monthly_limit : Decimal=Field(...,gt=0) 

##--5.ExpenseCreate -> setting up the expense
# the user sends this field for a new expense
class ExpenseCreate(BaseModel):
    amount: Decimal = Field(..., gt=0)
    category: str = Field(..., min_length=1, max_length=50)
    payment_method: Literal["upi", "card", "cash", "bank_transfer"]
    description: str | None = Field(None, max_length=255)
    expense_date: date = Field(default_factory=date.today)

##--6.ExpenseUpdate -> updating a particular expense
#- user let say wanna change some field in a previous expense
class ExpenseUpdate(BaseModel):
    amount: Decimal | None = Field(None, gt=0)
    category: str | None = Field(None, min_length=1, max_length=50)
    payment_method: Literal["upi", "card", "cash", "bank_transfer"] | None = None
    description: str | None = Field(None, max_length=255)
    expense_date: date | None = None

##--7.ExpenseResponse -> server sends it 
# it sends fields including the database id 
class ExpenseResponse(BaseModel):
    id: int
    user_id: int
    amount: Decimal
    category: str
    payment_method: str
    description: str | None
    expense_date: date
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


##--8.ExpenseCreateResponse
#- server sends it -> the saved expense plus the user's monthly spending and budget alert
class ExpenseCreateResponse(BaseModel):
    expense: ExpenseResponse
    monthly_spent: Decimal
    monthly_limit: Decimal | None
    budget_exceeded: bool
    alert_message: str | None = None

###---9.Now ham csv report extract krne k lie code likhege
class CategoryBreakdown(BaseModel):
    category: str
    total: Decimal
    count: int

class PaymentMethodBreakdown(BaseModel):
    payment_method: str
    total: Decimal
    count: int

class MonthlyAnalyticsResponse(BaseModel):
    year: int
    month: int
    total_spent: Decimal
    monthly_limit : Decimal | None
    remaining_budget : Decimal | None
    budget_used_percent : float | None
    by_category: list[CategoryBreakdown]
    by_payment_method: list[PaymentMethodBreakdown] 

class RecurringExpenseCreate(BaseModel):
    amount: Decimal = Field(..., gt=0)
    category: str = Field(..., min_length=1, max_length=50)
    payment_method: Literal["upi", "card", "cash", "bank_transfer"]
    description: str | None = Field(None, max_length=255)
    day_of_month: int = Field(..., ge=1, le=28)


class RecurringExpenseResponse(BaseModel):
    id: int
    user_id: int
    amount: Decimal
    category: str
    payment_method: str
    description: str | None
    day_of_month: int
    is_active: bool
    last_logged_month: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)



