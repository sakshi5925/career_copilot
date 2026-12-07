from sqlalchemy import Column, Integer, Text, String,DateTime
from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    Enum as SQLEnum
)
from sqlalchemy.sql import func
from enum import Enum as PyEnum
from app.db.database import Base

class UserRole(str, PyEnum):
    CANDIDATE = "candidate"
    RECRUITER = "recruiter"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(255), nullable=False)

    email = Column(String(255), unique=True, nullable=False, index=True)

    password_hash = Column(String(255), nullable=False)

    role = Column(
        SQLEnum(
            UserRole,
            name="userrole",
            values_callable=lambda enum_cls: [
                role.value for role in enum_cls
            ],
        ),
        nullable=False,
        default=UserRole.CANDIDATE,
        server_default="candidate",
    )

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )