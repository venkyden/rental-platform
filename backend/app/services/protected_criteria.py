"""
Criteria a landlord may not select tenants on, and a tenant profile must not carry.

Code pénal art. 225-1 and loi n° 89-462 art. 1 forbid refusing a rental because of
origin, nationality, sex or family situation. Roomivo never stores these as
preferences, so nothing downstream can route, filter or rank on them.
"""

from typing import Any

PROTECTED_PREFERENCE_KEYS = frozenset({"nationality", "nationality_preference", "gender"})
FORBIDDEN_TENANT_TYPES = frozenset({"family"})


def clean_tenant_types(types: Any) -> Any:
    """Drop tenant types that encode a protected ground (family situation)."""
    if not isinstance(types, list):
        return types
    return [t for t in types if not (isinstance(t, str) and t.lower() in FORBIDDEN_TENANT_TYPES)]


def strip_protected_criteria(value: Any) -> Any:
    """Return a copy of a preferences/answers structure without protected criteria.

    Works at any depth, so role-keyed preferences ({"tenant": {...}}) and
    onboarding responses are cleaned the same way as a flat answer dict.
    """
    if isinstance(value, dict):
        clean = {}
        for key, item in value.items():
            if isinstance(key, str) and key.lower() in PROTECTED_PREFERENCE_KEYS:
                continue
            if key == "accepted_tenant_types":
                clean[key] = clean_tenant_types(item)
            else:
                clean[key] = strip_protected_criteria(item)
        return clean
    return value
