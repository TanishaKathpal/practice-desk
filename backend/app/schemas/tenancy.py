import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.tenancy import FirmRole, MembershipStatus, WorkspaceStatus


def _normalize_email(value: str) -> str:
    cleaned = value.strip().lower()
    if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
        raise ValueError("Enter a valid email address.")
    return cleaned


class SignupRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    firm_name: str = Field(min_length=2, max_length=200)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return _normalize_email(v)

    @field_validator("full_name", "firm_name")
    @classmethod
    def strip_names(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Must be at least 2 non-whitespace characters.")
        return cleaned


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return _normalize_email(v)


class SwitchFirmRequest(BaseModel):
    firm_id: uuid.UUID


class SwitchClientRequest(BaseModel):
    client_id: uuid.UUID


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    is_active: bool


class FirmMembershipSummaryOut(BaseModel):
    firm_id: uuid.UUID
    firm_name: str
    firm_slug: str
    role: str
    status: str


class ClientWorkspaceOut(BaseModel):
    id: uuid.UUID
    firm_id: uuid.UUID
    name: str
    gstin: str | None
    status: str
    created_at: datetime


class AuthMeResponse(BaseModel):
    user: UserOut
    memberships: list[FirmMembershipSummaryOut]
    active_firm: FirmMembershipSummaryOut | None
    active_client: ClientWorkspaceOut | None
    accessible_clients: list[ClientWorkspaceOut]


class CreateFirmRequest(BaseModel):
    name: str = Field(min_length=2, max_length=200)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Firm name must be at least 2 characters.")
        return cleaned


class FirmOut(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    role: str
    status: str
    created_at: datetime


class FirmMemberOut(BaseModel):
    membership_id: uuid.UUID
    firm_id: uuid.UUID
    user_id: uuid.UUID
    email: str
    full_name: str
    role: str
    status: str
    created_at: datetime


class AddFirmMemberRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    full_name: str | None = Field(default=None, max_length=160)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    role: FirmRole = FirmRole.ACCOUNTANT

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return _normalize_email(v)


class UpdateFirmMemberRequest(BaseModel):
    role: FirmRole | None = None
    status: MembershipStatus | None = None


class CreateClientWorkspaceRequest(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    gstin: str | None = Field(default=None, max_length=32)
    assigned_user_ids: list[uuid.UUID] = Field(default_factory=list)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Client workspace name must be at least 2 characters.")
        return cleaned

    @field_validator("gstin")
    @classmethod
    def normalize_gstin(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().upper()
        return cleaned or None


class UpdateClientWorkspaceRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    gstin: str | None = Field(default=None, max_length=32)
    status: WorkspaceStatus | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Client workspace name must be at least 2 characters.")
        return cleaned

    @field_validator("gstin")
    @classmethod
    def normalize_gstin(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().upper()
        return cleaned or None


class ClientAssignmentOut(BaseModel):
    id: uuid.UUID
    firm_id: uuid.UUID
    client_workspace_id: uuid.UUID
    user_id: uuid.UUID
    email: str
    full_name: str
    role: str
    assigned_by: uuid.UUID | None
    created_at: datetime


class AssignClientMemberRequest(BaseModel):
    user_id: uuid.UUID
