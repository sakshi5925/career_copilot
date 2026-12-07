from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.auth.model import UserRole

class RegisterRequest(BaseModel):
    name: str = Field(max_length=255)
    email: str = Field(max_length=254)
    password: str = Field(max_length=72)
    role: UserRole = UserRole.CANDIDATE

    @field_validator("password")
    @classmethod
    def validate_password_byte_length(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 UTF-8 bytes")
        return value


class RegisterResponse(BaseModel):
    id: int
    name: str
    email: str

    class Config:
        from_attributes = True

class LoginRequest(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str

class CurrentUserResponse(BaseModel):
    id: int
    name: str
    email: str
    role: UserRole

    model_config = ConfigDict(from_attributes=True)