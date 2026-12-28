"""
AI Usage Pulse
Administrator Authentication Integration

Run from the ai-usage-analytics project root.

This installer updates:
1. backend/local_preview.py
2. frontend/src/services/previewSession.ts
3. frontend/src/services/previewMode.ts
4. frontend/src/components/layout/Header.tsx

Existing files are backed up before modification.
"""

from pathlib import Path
from datetime import datetime

import shutil
import re
import sys


# ============================================================
# SECTION 01 - Project Files
# ============================================================

backend = Path(
    "backend/local_preview.py"
)

session = Path(
    "frontend/src/services/previewSession.ts"
)

mode = session.with_name(
    "previewMode.ts"
)

header = Path(
    "frontend/src/components/layout/Header.tsx"
)

files = [
    backend,
    session,
    mode,
    header,
]


# ============================================================
# SECTION 02 - File Validation Helpers
# ============================================================

def read(p):

    if not p.is_file():

        sys.exit(
            "Required file missing: " + str(p)
        )

    return p.read_text(
        encoding="utf-8-sig"
    )


def sub(s, pattern, new):

    result, n = re.subn(
        pattern,
        lambda m: new,
        s,
    )

    if n != 1:

        sys.exit(
            "Unexpected source, no files changed: "
            + pattern[:75]
        )

    return result


def replace(s, old, new):

    return sub(
        s,
        re.escape(old),
        new,
    )


def require(s, *parts):

    for part in parts:

        if part not in s:

            sys.exit(
                "Missing expected code: " + part
            )


print()
print("================================================")
print("AI USAGE PULSE - ADMIN AUTHENTICATION SETUP")
print("================================================")
print()


# ============================================================
# SECTION 03 - Read Existing Project Files
# ============================================================

b, t, m, h = map(read, files)

if (
    "preview-admin/login" in b
    or "loginPreviewAdmin" in t
):

    sys.exit(
        "Already installed or partially updated. "
        "Check backups."
    )


require(
    read(
        backend.with_name(
            "admin_credentials.py"
        )
    ),
    "PASSWORD_HASHER =",
    "admin_credentials = Table(",
    "failed_attempts",
    "locked_until",
)


require(
    b,
    "def require_report_preview_access",
    "def require_admin_overview_preview_access",
    "def require_cost_centres_preview_access",
    "def require_preview_access",
    "app.include_router(",
)


require(
    t,
    "http://127.0.0.1:8001/api/v1",
    "function isCostCentreEmployeeEndpoint",
    "function notifySessionListeners",
)


require(
    h,
    "function handlePreviewChange",
    "setPreviewMode",
    "<header",
    "</header>",
)


require(
    m,
    "function getPreviewMode",
    "function setPreviewMode",
    "function resetPreviewMode",
)


print("Existing project files: PASS")
print("Administrator credential module: PASS")
print("Preview session module: PASS")
print("Header component: PASS")


# ============================================================
# SECTION 04 - Backend Authentication Imports
# ============================================================

b = replace(
    b,
    "import secrets\n",
    '''import secrets

from datetime import (
    datetime as _datetime,
    timezone as _timezone,
    timedelta as _delta,
)

from threading import Lock as _Lock

from argon2.exceptions import VerifyMismatchError

from sqlalchemy import (
    select as _select,
    update as _update,
)

from starlette.concurrency import run_in_threadpool

from admin_credentials import (
    admin_credentials as _admins,
    PASSWORD_HASHER as _hasher,
)
'''
)


# ============================================================
# SECTION 05 - Integrate Backend Authorization
# ============================================================

b = sub(
    b,
    r'or not secrets\.compare_digest\(\s*credentials\.credentials\.encode\(\s*"utf-8"\s*\),\s*session\.token\.encode\(\s*"utf-8"\s*\),\s*\)',
    '''or not _valid_preview_bearer(
            request,
            session,
            credentials.credentials,
        )'''
)


# ============================================================
# SECTION 06 - Administrator Authentication API
# ============================================================

block = '''

# ============================================================
# LOCAL ADMINISTRATOR AUTHENTICATION
# ============================================================

# This implementation is for a single-process local preview.
# A new administrator login supersedes the previous grant.

_grant_lock = _Lock()

_grant = None


# ============================================================
# Administrator Access Validation
# ============================================================

def _valid_preview_bearer(
    request,
    session,
    supplied,
):

    route = request.scope["route"].path

    protected = (

        route.startswith(
            (
                "/api/v1/admin/",
                "/api/v1/report-exports/",
            )
        )

        or route.startswith(
            "/api/v1/cost-centres/departments/"
        )

        or route == "/api/v1/preview-admin/logout"
    )

    if not protected:

        return secrets.compare_digest(
            supplied.encode(),
            session.token.encode(),
        )

    with _grant_lock:

        grant = _grant

        valid = (

            grant is not None

            and grant[0] is session

            and time.monotonic() < grant[2]

            and secrets.compare_digest(
                supplied.encode(),
                grant[1].encode(),
            )
        )

    if (
        not valid
        or not admin_overview_preview_approved()
    ):

        raise HTTPException(
            status_code=403,
            detail="Administrator verification required.",
        )

    return True


# ============================================================
# Administrator Password Verification
# ============================================================

def _authenticate_admin(
    password,
    session,
    db,
):

    global _grant

    try:

        row = db.execute(

            _select(_admins)

            .where(
                _admins.c.username == "admin"
            )

            .with_for_update()

        ).mappings().one_or_none()

        now = _datetime.now(_timezone.utc)

        if not row or not row["is_active"]:

            raise HTTPException(
                403,
                "Admin sign-in failed.",
            )

        locked = row["locked_until"]

        if locked and locked > now:

            raise HTTPException(
                429,
                "Try again after the lockout.",
            )

        update = _update(_admins).where(
            _admins.c.id == row["id"]
        )

        try:

            _hasher.verify(
                row["password_hash"],
                password,
            )

        except VerifyMismatchError:

            count = (
                0 if locked
                else row["failed_attempts"]
            ) + 1

            db.execute(

                update.values(

                    failed_attempts=count,

                    locked_until=(
                        now + _delta(minutes=15)
                        if count >= 5
                        else None
                    ),
                )
            )

            db.commit()

            raise HTTPException(
                429 if count >= 5 else 403,
                "Admin sign-in failed.",
            ) from None

        db.execute(

            update.values(

                failed_attempts=0,

                locked_until=None,

                last_login_at=now,
            )
        )

        db.commit()

        with _grant_lock:

            deadline = min(
                session.expires_at,
                time.monotonic() + 900,
            )

            seconds = int(
                deadline - time.monotonic()
            )

            if seconds < 1:

                raise HTTPException(
                    401,
                    "Preview expired.",
                )

            token = secrets.token_urlsafe(48)

            _grant = (
                session,
                token,
                deadline,
            )

        return {
            "token": token,
            "expires_in": seconds,
        }

    except HTTPException:

        raise

    except Exception:

        db.rollback()

        raise HTTPException(
            503,
            "Admin verification unavailable.",
        ) from None


# ============================================================
# Administrator Login Endpoint
# ============================================================

@app.post(
    "/api/v1/preview-admin/login",
    dependencies=[
        Depends(require_preview_access)
    ],
)
async def preview_admin_login(
    request: Request,
    db: Session = Depends(get_db),
):

    if not admin_overview_preview_approved():

        raise HTTPException(
            403,
            "Admin preview disabled.",
        )

    if (
        request.headers.get(
            "content-type",
            "",
        ).split(";")[0]
        != "application/json"
    ):

        raise HTTPException(
            415,
            "JSON required.",
        )

    import json

    raw = bytearray()

    async for chunk in request.stream():

        if len(raw) + len(chunk) > 2048:

            raise HTTPException(
                413,
                "Request too large.",
            )

        raw.extend(chunk)

    try:

        password = json.loads(raw)["password"]

        if (
            not isinstance(password, str)
            or not 1 <= len(password) <= 128
        ):

            raise ValueError()

        password.encode("utf-8")

    except (
        ValueError,
        KeyError,
        TypeError,
        RecursionError,
    ):

        raise HTTPException(
            400,
            "Invalid input.",
        ) from None

    return await run_in_threadpool(
        _authenticate_admin,
        password,
        request.app.state.preview_session,
        db,
    )


# ============================================================
# Administrator Logout Endpoint
# ============================================================

@app.post(
    "/api/v1/preview-admin/logout",
    dependencies=[
        Depends(require_preview_access)
    ],
)
def preview_admin_logout(
    request: Request,
):

    global _grant

    with _grant_lock:

        if _grant and secrets.compare_digest(

            request.headers[
                "authorization"
            ].split()[-1].encode(),

            _grant[1].encode(),
        ):

            _grant = None

    return {
        "active": False,
    }


'''


anchor = (
    "def require_department_adoption_preview_access("
)

b = replace(
    b,
    anchor,
    block + anchor,
)


# Validate backend Python syntax before saving.

compile(
    b,
    str(backend),
    "exec",
)

print("Backend authentication API prepared: PASS")
print("Backend Python syntax validation: PASS")


# ============================================================
# SECTION 07 - Frontend Protected Request Authorization
# ============================================================

t = replace(
    t,
    '  return `Bearer ${session.token}`;',
    '''  if (

    endpoint === ADMIN_OVERVIEW_ENDPOINT ||

    endpoint.startsWith("/report-exports/") ||

    isCostCentreEmployeeEndpoint(endpoint)

  ) {

    if (
      !grant ||
      !hasAdminGrant(session.cacheScope)
    ) {

      throw new Error(
        "Administrator verification required.",
      );
    }

    return `Bearer ${grant.token}`;
  }

  return `Bearer ${session.token}`;'''
)


t = replace(
    t,
    "  session = null;",
    "  revokePreviewAdmin();\n  session = null;",
)


t = replace(
    t,
    "  session = {",
    "  revokePreviewAdmin();\n  session = {",
)


# ============================================================
# SECTION 08 - Frontend Administrator Session Management
# ============================================================

t += '''

/* ============================================================
   Administrator Preview Session Management
   ============================================================ */

let grant: {
  token: string;
  scope: string;
  expires: number;
} | null = null;

let adminTimer:
  ReturnType<typeof setTimeout> | undefined;


/* ============================================================
   Validate Administrator Session
   ============================================================ */

export function hasAdminGrant(
  scope: string | null,
): boolean {

  return (

    scope !== null &&

    grant !== null &&

    grant.scope === scope &&

    Date.now() < grant.expires &&

    hasActivePreviewSession(scope)
  );
}


/* ============================================================
   Revoke Backend Administrator Token
   ============================================================ */

async function discardToken(
  token: string,
): Promise<boolean> {

  try {

    const result = await fetch(

      PREVIEW_API_URL + "/preview-admin/logout",

      {
        method: "POST",

        headers: {
          Authorization: "Bearer " + token,
        },

        redirect: "error",

        credentials: "omit",

        cache: "no-store",

        keepalive: true,
      },
    );

    return (
      result.ok ||
      result.status === 401 ||
      result.status === 403
    );

  } catch {

    return false;
  }
}


/* ============================================================
   Clear Administrator Access
   ============================================================ */

export function revokePreviewAdmin(): void {

  const previous = grant;

  grant = null;

  clearTimeout(adminTimer);

  if (previous) {

    void discardToken(previous.token).then(
      (ok) => {

        if (!ok) {

          console.warn(
            "Admin sign-out could not be confirmed. Restart the preview backend.",
          );
        }
      },
    );
  }
}


/* ============================================================
   Administrator Login
   ============================================================ */

export async function loginPreviewAdmin(
  scope: string,
  password: string,
  signal: AbortSignal,
  onExpiry: () => void,
): Promise<void> {

  if (

    !session ||

    !hasActivePreviewSession(scope) ||

    !isAdminOverviewPreviewEnabled()

  ) {

    throw new Error(
      "Admin Preview is unavailable.",
    );
  }

  const started = Date.now();

  const response = await fetch(

    PREVIEW_API_URL + "/preview-admin/login",

    {
      method: "POST",

      signal,

      credentials: "omit",

      redirect: "error",

      cache: "no-store",

      headers: {

        Authorization:
          "Bearer " + session.token,

        "Content-Type":
          "application/json",
      },

      body: JSON.stringify({
        password,
      }),
    },
  );

  if (response.status === 429) {

    throw new Error(
      "Account locked. Try again in 15 minutes.",
    );
  }

  if (response.status === 401) {

    throw new Error(
      "Preview expired. Start a new session.",
    );
  }

  if (response.status === 403) {

    throw new Error(
      "Sign-in denied. Check the password and admin approval.",
    );
  }

  if (!response.ok) {

    throw new Error(
      "Admin verification unavailable.",
    );
  }

  const data = await response.json();

  if (

    typeof data.token !== "string" ||

    !/^[A-Za-z0-9_-]{64}$/.test(data.token) ||

    !Number.isInteger(data.expires_in) ||

    data.expires_in < 1 ||

    data.expires_in > 900

  ) {

    throw new Error(
      "Invalid admin session.",
    );
  }

  const expires =
    started + data.expires_in * 1000;

  if (

    signal.aborted ||

    !hasActivePreviewSession(scope) ||

    expires <= Date.now()

  ) {

    void discardToken(data.token);

    throw new Error(
      "Preview session expired.",
    );
  }

  clearTimeout(adminTimer);

  grant = {
    scope,
    token: data.token,
    expires,
  };

  adminTimer = setTimeout(() => {

    revokePreviewAdmin();

    onExpiry();

  }, expires - Date.now());
}

'''


print("Frontend administrator session prepared: PASS")


# ============================================================
# SECTION 09 - Secure Preview Mode Switching
# ============================================================

m = (
    'import { hasAdminGrant, revokePreviewAdmin } '
    'from "./previewSession";\n'
    + m
)


m = replace(
    m,
    "return selectedMode;",
    'return hasAdminGrant(cacheScope) ? selectedMode : "user";',
)


m = replace(
    m,
    "  selectedMode = mode;",
    '''  if (
    mode === "admin" &&
    !hasAdminGrant(cacheScope)
  ) {
    return false;
  }

  if (mode === "user") {
    revokePreviewAdmin();
  }

  selectedMode = mode;'''
)


m = replace(
    m,
    "export function resetPreviewMode(): void {",
    """export function resetPreviewMode(): void {

  revokePreviewAdmin();""",
)


print("Preview mode authentication checks prepared: PASS")


# ============================================================
# SECTION 10 - Header Authentication Imports
# ============================================================

h = '''import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  loginPreviewAdmin,
} from "../../services/previewSession";

''' + h


# ============================================================
# SECTION 11 - Password Popup Controller
# ============================================================

h = replace(
    h,
    "  function handlePreviewChange(value: string) {",
    '''  const dialog =
    useRef<HTMLDialogElement>(null);

  const pending =
    useRef<AbortController | null>(null);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  useEffect(() => {

    return () => {

      pending.current?.abort();
    };

  }, [cacheScope]);


  function closePrompt() {

    pending.current?.abort();

    pending.current = null;

    dialog.current
      ?.querySelector("form")
      ?.reset();

    dialog.current?.close();

    setBusy(false);

    setError("");
  }


  async function verify(
    form: HTMLFormElement,
  ) {

    if (

      !cacheScope ||

      pending.current ||

      !adminPreviewAvailable

    ) {
      return;
    }

    const controller =
      new AbortController();

    pending.current = controller;

    setBusy(true);

    setError("");

    const field =
      form.elements.namedItem(
        "password",
      ) as HTMLInputElement;

    try {

      const result = loginPreviewAdmin(

        cacheScope,

        field.value,

        controller.signal,

        () => {

          resetPreviewMode();

          queryClient.clear();

          navigate(
            APP_ROUTES.DASHBOARD,
            { replace: true },
          );
        },
      );

      field.value = "";

      await result;

      if (

        controller.signal.aborted ||

        !setPreviewMode("admin", cacheScope)

      ) {

        resetPreviewMode();

        return;
      }

      queryClient.clear();

      navigate(
        APP_ROUTES.DASHBOARD,
        { replace: true },
      );

      closePrompt();

    } catch (e) {

      if (!controller.signal.aborted) {

        setError(

          e instanceof Error &&
          !(e instanceof TypeError)

            ? e.message

            : "Cannot reach the preview server.",
        );
      }

    } finally {

      if (pending.current === controller) {

        pending.current = null;

        setBusy(false);
      }
    }
  }


  function handlePreviewChange(value: string) {

    if (value === "admin") {

      if (
        adminPreviewAvailable &&
        !isAdminPreview
      ) {

        dialog.current?.showModal();
      }

      return;
    }'''
)


# Remove the previous direct administrator switch check.

h = sub(
    h,
    r'\s*if\s*\(\s*value === "admin" &&\s*!adminPreviewAvailable\s*\)\s*\{\s*return;\s*\}',
    "",
)


# ============================================================
# SECTION 12 - Administrator Password Popup UI
# ============================================================

h = replace(
    h,
    "    </header>",
    '''      {/* Administrator Authentication Popup */}

      {showPreviewSwitch && (

        <dialog
          ref={dialog}
          aria-labelledby="admin-title"
          onCancel={(event) => {

            event.preventDefault();

            closePrompt();
          }}
          className="
            m-auto
            w-[min(90vw,390px)]
            rounded-xl
            bg-white
            p-6
            shadow-xl
            backdrop:bg-slate-900/50
          "
        >

          <form
            onSubmit={(event) => {

              event.preventDefault();

              void verify(event.currentTarget);
            }}
          >

            <div
              className="
                mb-4 flex h-11 w-11
                items-center justify-center
                rounded-xl
                bg-blue-50 text-blue-600
              "
            >
              <ShieldCheck size={24} />
            </div>

            <h2
              id="admin-title"
              className="
                text-lg font-semibold
                text-slate-900
              "
            >
              Administrator Authentication
            </h2>

            <p
              className="
                my-3 text-sm
                leading-5 text-slate-600
              "
            >
              Verify your administrator password
              to access Admin Preview.
            </p>

            <div className="mb-4">

              <label
                htmlFor="admin-username"
                className="
                  mb-2 block text-sm
                  font-medium text-slate-700
                "
              >
                Username
              </label>

              <input
                id="admin-username"
                type="text"
                value="admin"
                readOnly
                autoComplete="username"
                className="
                  block w-full rounded-lg
                  border border-slate-200
                  bg-slate-50
                  px-3 py-2
                  text-sm text-slate-600
                "
              />

            </div>

            <div>

              <label
                htmlFor="admin-password"
                className="
                  mb-2 block text-sm
                  font-medium text-slate-700
                "
              >
                Password
              </label>

              <input
                id="admin-password"
                name="password"
                type="password"
                placeholder="Enter administrator password"
                autoComplete="off"
                required
                maxLength={128}
                readOnly={busy}
                className="
                  block w-full
                  rounded-lg border
                  border-slate-300
                  px-3 py-2 text-sm
                  outline-none
                  focus:border-blue-500
                  focus:ring-2
                  focus:ring-blue-100
                "
              />

            </div>

            {error && (

              <div
                role="alert"
                className="
                  mt-3 rounded-lg
                  border border-red-200
                  bg-red-50
                  px-3 py-2
                  text-sm text-red-700
                "
              >
                {error}
              </div>

            )}

            <p
              className="
                mt-3 text-xs
                text-slate-500
              "
            >
              Administrator access expires
              automatically after up to 15 minutes.
            </p>

            <div
              className="
                mt-5 flex items-center
                justify-end gap-3
                text-sm
              "
            >

              <button
                type="button"
                onClick={closePrompt}
                className="
                  rounded-lg
                  border border-slate-200
                  px-4 py-2
                  font-medium text-slate-600
                  hover:bg-slate-50
                "
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={busy}
                className="
                  rounded-lg
                  bg-blue-600
                  px-4 py-2
                  font-medium text-white
                  hover:bg-blue-700
                  disabled:cursor-not-allowed
                  disabled:opacity-60
                "
              >
                {busy
                  ? "Verifying..."
                  : "Verify & Continue"}
              </button>

            </div>

          </form>

        </dialog>

      )}

    </header>'''
)


print("Administrator password popup prepared: PASS")


# ============================================================
# SECTION 13 - Prepare Updated Files
# ============================================================

out = [
    b,
    t,
    m,
    h,
]


# ============================================================
# SECTION 14 - Automatic Backup
# ============================================================

backup = (
    Path(".preview-backups")
    / datetime.now().strftime(
        "%Y%m%d-%H%M%S"
    )
)

backup.mkdir(
    parents=True,
    exist_ok=False,
)

for p in files:

    shutil.copy2(
        p,
        backup / p.name,
    )


print()
print("Original project files backed up successfully.")
print("Backup directory:", backup)


# ============================================================
# SECTION 15 - Apply Updates
# ============================================================

try:

    for p, content in zip(files, out):

        p.write_text(
            content,
            encoding="utf-8",
        )

        print("Updated:", p)

except BaseException:

    print()
    print("Update failed. Restoring original files.")

    for p in files:

        shutil.copy2(
            backup / p.name,
            p,
        )

    raise


# ============================================================
# SECTION 16 - Final Result
# ============================================================

print()
print("================================================")
print("ADMIN AUTHENTICATION INTEGRATION INSTALLED")
print("================================================")
print("Administrator login endpoint added")
print("Administrator logout endpoint added")
print("Password verification added")
print("Failed login limit: 5 attempts")
print("Account lockout duration: 15 minutes")
print("Admin session duration: Up to 15 minutes")
print("Employee API protection added")
print("Report export API protection added")
print("Administration API protection added")
print("Frontend password popup added")
print("Original files backed up")
print("================================================")
print()
print("Run backend validation and frontend build next.")