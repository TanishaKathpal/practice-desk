"""Idempotent demo seed script for Practice Desk (Milestone 3).

Creates two independent accounting firms, multiple client workspaces inside Firm 1,
and role-scoped demo users without embedding any demo accounts in production code.

Usage (from repository root):
    $env:DEMO_SEED_PASSWORD="<demo-password>"
    .\backend\.venv\Scripts\python.exe .\scripts\seed_demo.py
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(REPO_ROOT / ".env")

from app.core.security import hash_password  # noqa: E402
from app.db.session import get_session_factory  # noqa: E402
from app.models.tenancy import (  # noqa: E402
    ClientAssignment,
    ClientWorkspace,
    Firm,
    FirmMembership,
    FirmRole,
    MembershipStatus,
    User,
    WorkspaceStatus,
)


def _get_or_create_user(db: Session, *, email: str, full_name: str, password: str) -> User:
    normalized = email.strip().lower()
    user = db.scalar(select(User).where(func.lower(User.email) == normalized))
    if user is None:
        user = User(
            email=normalized,
            full_name=full_name,
            password_hash=hash_password(password),
            is_active=True,
        )
        db.add(user)
        db.flush()
    return user


def _get_or_create_firm(db: Session, *, name: str, slug: str) -> Firm:
    firm = db.scalar(select(Firm).where(Firm.slug == slug))
    if firm is None:
        firm = Firm(name=name, slug=slug)
        db.add(firm)
        db.flush()
    return firm


def _ensure_membership(db: Session, *, firm: Firm, user: User, role: FirmRole) -> FirmMembership:
    membership = db.scalar(
        select(FirmMembership).where(
            FirmMembership.firm_id == firm.id,
            FirmMembership.user_id == user.id,
        )
    )
    if membership is None:
        membership = FirmMembership(
            firm_id=firm.id,
            user_id=user.id,
            role=role.value,
            status=MembershipStatus.ACTIVE.value,
        )
        db.add(membership)
        db.flush()
    return membership


def _get_or_create_client(
    db: Session,
    *,
    firm: Firm,
    name: str,
    gstin: str,
    created_by: User,
) -> ClientWorkspace:
    ws = db.scalar(
        select(ClientWorkspace).where(
            ClientWorkspace.firm_id == firm.id,
            ClientWorkspace.name == name,
        )
    )
    if ws is None:
        ws = ClientWorkspace(
            firm_id=firm.id,
            name=name,
            gstin=gstin,
            status=WorkspaceStatus.ACTIVE.value,
            created_by=created_by.id,
        )
        db.add(ws)
        db.flush()
    return ws


def _ensure_assignment(
    db: Session,
    *,
    firm: Firm,
    client: ClientWorkspace,
    user: User,
    assigned_by: User,
) -> ClientAssignment:
    assignment = db.scalar(
        select(ClientAssignment).where(
            ClientAssignment.firm_id == firm.id,
            ClientAssignment.client_workspace_id == client.id,
            ClientAssignment.user_id == user.id,
        )
    )
    if assignment is None:
        assignment = ClientAssignment(
            firm_id=firm.id,
            client_workspace_id=client.id,
            user_id=user.id,
            assigned_by=assigned_by.id,
        )
        db.add(assignment)
        db.flush()
    return assignment


def seed_demo_data(demo_password: str) -> None:
    session_factory = get_session_factory()
    db = session_factory()
    try:
        # Firm 1: Mehta & Associates LLP (with 3 client workspaces and 3 members)
        firm_mehta = _get_or_create_firm(
            db, name="Mehta & Associates LLP", slug="mehta-associates"
        )
        riya = _get_or_create_user(
            db,
            email="riya@mehta-llp.example",
            full_name="Riya Sharma",
            password=demo_password,
        )
        arjun = _get_or_create_user(
            db,
            email="arjun@mehta-llp.example",
            full_name="Arjun Verma",
            password=demo_password,
        )
        juniper_client_user = _get_or_create_user(
            db,
            email="portal@juniper-transit.example",
            full_name="Karan Patel",
            password=demo_password,
        )

        _ensure_membership(db, firm=firm_mehta, user=riya, role=FirmRole.OWNER)
        _ensure_membership(db, firm=firm_mehta, user=arjun, role=FirmRole.ACCOUNTANT)
        _ensure_membership(
            db, firm=firm_mehta, user=juniper_client_user, role=FirmRole.CLIENT_USER
        )

        ws_juniper = _get_or_create_client(
            db,
            firm=firm_mehta,
            name="Juniper Transit Ltd",
            gstin="27AABCJ4821K1Z9",
            created_by=riya,
        )
        ws_meridian = _get_or_create_client(
            db,
            firm=firm_mehta,
            name="Meridian Venue Works",
            gstin="29AABCM7310D1Z2",
            created_by=riya,
        )
        ws_cedar = _get_or_create_client(
            db,
            firm=firm_mehta,
            name="Cedar Fulfilment Pvt Ltd",
            gstin="07AABCC9182F1Z5",
            created_by=riya,
        )

        # Arjun is assigned to Juniper and Cedar (NOT Meridian) to demonstrate client isolation.
        _ensure_assignment(
            db, firm=firm_mehta, client=ws_juniper, user=arjun, assigned_by=riya
        )
        _ensure_assignment(
            db, firm=firm_mehta, client=ws_cedar, user=arjun, assigned_by=riya
        )
        # Client user Karan is assigned strictly to Juniper Transit Ltd.
        _ensure_assignment(
            db,
            firm=firm_mehta,
            client=ws_juniper,
            user=juniper_client_user,
            assigned_by=riya,
        )

        # Firm 2: Kulkarni Tax Advisory (completely isolated second firm)
        firm_kulkarni = _get_or_create_firm(
            db, name="Kulkarni Tax Advisory", slug="kulkarni-tax"
        )
        vikram = _get_or_create_user(
            db,
            email="vikram@kulkarni-tax.example",
            full_name="Vikram Kulkarni",
            password=demo_password,
        )
        _ensure_membership(db, firm=firm_kulkarni, user=vikram, role=FirmRole.OWNER)
        _get_or_create_client(
            db,
            firm=firm_kulkarni,
            name="Horizon Logistics India",
            gstin="27AABCH5512M1Z1",
            created_by=vikram,
        )

        db.commit()
        print(
            "Demo seed complete:\n"
            f"  Firm 1: {firm_mehta.name} ({firm_mehta.id}) -> "
            f"{ws_juniper.name}, {ws_meridian.name}, {ws_cedar.name}\n"
            f"  Firm 2: {firm_kulkarni.name} ({firm_kulkarni.id}) -> Horizon Logistics India"
        )
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed demo firms, users, and client workspaces.")
    parser.add_argument(
        "--password",
        default=os.environ.get("DEMO_SEED_PASSWORD", ""),
        help="Password for seeded demo accounts (defaults to DEMO_SEED_PASSWORD env var).",
    )
    args = parser.parse_args()
    if len(args.password) < 8:
        print(
            "Error: Set DEMO_SEED_PASSWORD (min 8 chars) or pass --password before seeding.",
            file=sys.stderr,
        )
        return 1

    seed_demo_data(args.password)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
