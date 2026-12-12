from fastapi import FastAPI
from database import Base, engine
import models  # noqa: F401
import auth
import expenses

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Expense Tracker & Splitwise API")


@app.get("/health")
def health_check():
    return {"status": "ok"}

app.include_router(auth.router)
app.include_router(expenses.router)


from fastapi import FastAPI
from database import Base, engine
import models  # noqa: F401
import auth
import expenses
import recurring

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Expense Tracker & Splitwise API")


@app.get("/health")
def health_check():
    return {"status": "ok"}


app.include_router(auth.router)
app.include_router(expenses.router)
app.include_router(recurring.router)