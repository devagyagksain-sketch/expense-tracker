import os

from datetime import datetime, timedelta, timezone

import jwt
from jwt.exceptions import InvalidTokenError

from dotenv import load_dotenv

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer,OAuth2PasswordRequestForm

from pwdlib import PasswordHash

from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import BudgetUpdate,Token,UserCreate,UserResponse


load_dotenv() #it reads the variables from your .env file

SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM  = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
)#we need to cast this thing cuz it reads in string from the dot env

if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY is missing")
#we want the secret key otherwise we won't be able to generate the JWT so better
#raise an error earlier instead of facing problem later

router = APIRouter(
    prefix = "/auth" ,
    tags = ["Authentication"]
)
#isse mtlb hai ki jab tum badme @router.post("/login") kroge na it would mean
# /auth/login

password_hash = PasswordHash.recommended()
#it is just a utility -> think of it like buying a calculator -> for every calcn you won't buy a new one


oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/login"
)
#This creates a FastAPI dependency that looks for Authorization Header , Expects the
#Bearer authentication scheme , Extracts the token after Bearer
#Makes that token available to your endpoint or Dependency
#what does tokenUrl does ? ->
## Tells Swagger UI (/docs) which endpoint to hit to obtain a bearer token (does not restrict where this dependency runs)

def create_access_token(user_id:int)->str:
    #1.Now every JWT has its own expirytime right
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub" : str(user_id) ,#1 consists of user_id
        "exp" : expire ,#2 consists of expiry of token
    }

    return jwt.encode(
        payload ,
        SECRET_KEY ,
        algorithm=ALGORITHM
    )

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"}
    )

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )
        user_id = int(payload.get("sub"))
    except (InvalidTokenError, ValueError, TypeError):
        raise credentials_exception

    user = db.scalar(select(User).where(User.id == user_id))

    if user is None:
        raise credentials_exception

    return user

    #1.jwt.decode ke andar there are two verifying stages
    #2.first is the token -> it is correct or not
    #3.then is wether the token is expired or not

    #--token verification alone is not enough , ky pta
    #--user_id ka bnda deleted hai database se but uska valid JWT exist krta hai
    #--therefore database check is also a necessity

@router.post(
    "/register",
    status_code=201,
    response_model=UserResponse
)
def register_user(
    user_data : UserCreate ,
    db: Session = Depends(get_db)
):
    existing_user = db.scalar(select(User).where(User.email==user_data.email))

    if existing_user is not None:
        raise HTTPException(
            status_code=400 , #client side error
            detail= "Email is already register SIR , try using a different one :)."
        )
    
    hashed_password = password_hash.hash(user_data.password) 
    new_user = User(
    name=user_data.name,
    email=user_data.email,
    hashed_password=hashed_password,
    monthly_limit=user_data.monthly_limit,
)

    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user



@router.post("/login", response_model=Token)
def login_user(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    # form_data gives FastAPI an object with username and password fields.
    # In this login flow, the user enters their email in the username field.
    user = db.scalar(
        select(User).where(User.email == form_data.username)
    )

    if user is None or not password_hash.verify(
        form_data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    return {
        "access_token" : create_access_token(user.id) ,
        "token_type" : "bearer"
    }

    #the return statement completely matches the token _ schema 

@router.get("/me",response_model=UserResponse) #profile dekhna :)
def get_me(
    current_user : User = Depends(get_current_user),
):
    return current_user 


@router.patch("/budget", response_model=UserResponse)
def update_budget(
    budget: BudgetUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    current_user.monthly_limit = budget.monthly_limit
    db.commit()
    db.refresh(current_user)
    return current_user
    
