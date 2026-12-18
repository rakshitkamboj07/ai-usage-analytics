import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Settings2,
  X,
} from "lucide-react";

import SettingsNavigation, {
  DEFAULT_SETTINGS_CATEGORY,
  type SettingsCategory,
} from "./components/SettingsNavigation";

import GeneralSettings from "./components/GeneralSettings";

import ProfileSettings from "./components/ProfileSettings";

import AppearanceSettings from "./components/AppearanceSettings";

import ReportPreferences from "./components/ReportPreferences";

import PrivacySecurity from "./components/PrivacySecurity";

import AboutSettings from "./components/AboutSettings";

import {
  SettingsActionBar,
} from "./components/SettingsControls";

import {
  getDefaultPreferences,
  loadPreferences,
  preferencesAreEqual,
  resetPreferences,
  savePreferences,
  subscribeToPreferenceChanges,
  type DashboardPreferences,
} from "./settings.preferences";

/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

type Props = {
  preview: boolean;
  active: boolean;
  reports: boolean;
  generation: boolean;
  end: (() => void) | undefined;
};

/* ============================================================
   SECTION 02 - Settings Categories
   ============================================================ */

type EditableCategory =
  | "general"
  | "appearance"
  | "reports";

type PreferenceKey = keyof DashboardPreferences;

const EDITABLE_CATEGORIES: readonly EditableCategory[] = [
  "general",
  "appearance",
  "reports",
];

const CATEGORY_FIELDS: Record<
  EditableCategory,
  readonly PreferenceKey[]
> = {
  general: [
    "landingPage",
    "dashboardPeriod",
    "dateFormat",
    "timeFormat",
    "timeZone",
    "numberLocale",
  ],

  appearance: [
    "theme",
    "density",
    "sidebarCollapsed",
    "reduceMotion",
  ],

  reports: [
    "reportTemplate",
    "reportPeriod",
    "reportFormat",
    "includeCharts",
    "includeMethodology",
  ],
};

const CATEGORY_LABELS: Record<
  SettingsCategory,
  string
> = {
  profile: "Profile",
  general: "General",
  appearance: "Appearance",
  reports: "Report preferences",
  privacy: "Privacy & security",
  about: "About",
};

/* ============================================================
   SECTION 03 - Notification Types
   ============================================================ */

type NotificationType =
  | "success"
  | "error"
  | "warning";

interface SettingsNotification {
  type: NotificationType;
  message: string;
}

/* ============================================================
   SECTION 04 - Category Utilities
   ============================================================ */

function isEditableCategory(
  category: SettingsCategory,
): category is EditableCategory {
  return (
    category === "general" ||
    category === "appearance" ||
    category === "reports"
  );
}

function categoryHasChanges(
  category: EditableCategory,
  saved: DashboardPreferences,
  draft: DashboardPreferences,
): boolean {
  return CATEGORY_FIELDS[category].some(
    (field) => saved[field] !== draft[field],
  );
}

function restoreCategoryDefaults(
  category: EditableCategory,
  current: DashboardPreferences,
): DashboardPreferences {
  const defaults = getDefaultPreferences();

  switch (category) {
    case "general":
      return {
        ...current,

        landingPage: defaults.landingPage,

        dashboardPeriod: defaults.dashboardPeriod,

        dateFormat: defaults.dateFormat,

        timeFormat: defaults.timeFormat,

        timeZone: defaults.timeZone,

        numberLocale: defaults.numberLocale,
      };

    case "appearance":
      return {
        ...current,

        theme: defaults.theme,

        density: defaults.density,

        sidebarCollapsed:
          defaults.sidebarCollapsed,

        reduceMotion: defaults.reduceMotion,
      };

    case "reports":
      return {
        ...current,

        reportTemplate: defaults.reportTemplate,

        reportPeriod: defaults.reportPeriod,

        reportFormat: defaults.reportFormat,

        includeCharts: defaults.includeCharts,

        includeMethodology:
          defaults.includeMethodology,
      };
  }
}

/* ============================================================
   SECTION 05 - Notification Banner
   ============================================================ */

interface NotificationBannerProps {
  notification: SettingsNotification;
  onDismiss: () => void;
}

function NotificationBanner({
  notification,
  onDismiss,
}: NotificationBannerProps) {
  const success =
    notification.type === "success";

  const warning =
    notification.type === "warning";

  const Icon = success
    ? CheckCircle2
    : warning
      ? AlertTriangle
      : AlertCircle;

  const styles = success
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : warning
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-red-200 bg-red-50 text-red-800";

  return (
    <div
      role={success ? "status" : "alert"}
      className={`
        flex items-start gap-3
        rounded-xl border
        px-4 py-3
        ${styles}
      `}
    >
      <Icon
        size={18}
        strokeWidth={1.9}
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      />

      <p
        className="
          min-w-0 flex-1
          text-sm leading-6
        "
      >
        {notification.message}
      </p>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="
          inline-flex h-7 w-7
          shrink-0 items-center
          justify-center rounded-md
          transition-colors
          hover:bg-black/5
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-current
        "
      >
        <X
          size={16}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

/* ============================================================
   SECTION 06 - External Preference Changes
   ============================================================ */

interface PreferenceConflictProps {
  onReload: () => void;
  onKeep: () => void;
}

function PreferenceConflict({
  onReload,
  onKeep,
}: PreferenceConflictProps) {
  return (
    <div
      role="alert"
      className="
        rounded-xl border
        border-amber-200
        bg-amber-50 p-4
      "
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          size={19}
          aria-hidden="true"
          className="
            mt-0.5 shrink-0
            text-amber-700
          "
        />

        <div className="min-w-0 flex-1">
          <h3
            className="
              text-sm font-semibold
              text-amber-900
            "
          >
            Preferences changed in another tab
          </h3>

          <p
            className="
              mt-1 text-sm leading-6
              text-amber-800
            "
          >
            Another browser tab saved updated
            preferences. You can load those settings
            or keep your current changes and save
            them over the latest preferences.
          </p>

          <div
            className="
              mt-3 flex flex-wrap
              items-center gap-3
            "
          >
            <button
              type="button"
              onClick={onReload}
              className="
                rounded-lg border
                border-amber-300
                bg-white px-3 py-2
                text-sm font-medium
                text-amber-900
                transition-colors
                hover:bg-amber-100
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-amber-600
              "
            >
              Load latest settings
            </button>

            <button
              type="button"
              onClick={onKeep}
              className="
                rounded-lg px-3 py-2
                text-sm font-medium
                text-amber-900
                transition-colors
                hover:bg-amber-100
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-amber-600
              "
            >
              Keep my changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   SECTION 07 - Main Settings Component
   ============================================================ */

export default function Settings({
  preview,
  active,
  reports,
  generation,
  end,
}: Props) {
  /* ----------------------------------------------------------
     Initial Preferences
     ---------------------------------------------------------- */

  const [initialPreferences] =
    useState<DashboardPreferences>(
      () => loadPreferences(),
    );

  const [savedPreferences, setSavedPreferences] =
    useState<DashboardPreferences>(
      initialPreferences,
    );

  const [draftPreferences, setDraftPreferences] =
    useState<DashboardPreferences>(
      initialPreferences,
    );

  /* ----------------------------------------------------------
     Navigation
     ---------------------------------------------------------- */

  const [activeCategory, setActiveCategory] =
    useState<SettingsCategory>(
      DEFAULT_SETTINGS_CATEGORY,
    );

  /* ----------------------------------------------------------
     Notifications
     ---------------------------------------------------------- */

  const [notification, setNotification] =
    useState<SettingsNotification | null>(
      null,
    );

  const [externalPreferences, setExternalPreferences] =
    useState<DashboardPreferences | null>(
      null,
    );

  const [saving, setSaving] =
    useState(false);

  const contentRef =
    useRef<HTMLDivElement | null>(null);

  /* ==========================================================
     SECTION 08 - Preference Change Detection
     ========================================================== */

  const dirty = useMemo(
    () =>
      !preferencesAreEqual(
        savedPreferences,
        draftPreferences,
      ),
    [
      savedPreferences,
      draftPreferences,
    ],
  );

  const dirtyCategories = useMemo<
    SettingsCategory[]
  >(
    () =>
      EDITABLE_CATEGORIES.filter(
        (category) =>
          categoryHasChanges(
            category,
            savedPreferences,
            draftPreferences,
          ),
      ),
    [
      savedPreferences,
      draftPreferences,
    ],
  );

  const editable =
    isEditableCategory(activeCategory);

  const hasExternalConflict =
    externalPreferences !== null;

  /* ==========================================================
     SECTION 09 - Current State References
     ========================================================== */

  const savedRef =
    useRef(savedPreferences);

  const draftRef =
    useRef(draftPreferences);

  useEffect(() => {
    savedRef.current = savedPreferences;
    draftRef.current = draftPreferences;
  }, [
    savedPreferences,
    draftPreferences,
  ]);

  /* ==========================================================
     SECTION 10 - Notification Management
     ========================================================== */

  const notify = useCallback(
    (
      type: NotificationType,
      message: string,
    ) => {
      setNotification({
        type,
        message,
      });
    },
    [],
  );

  const clearNotification =
    useCallback(() => {
      setNotification(null);
    }, []);

  useEffect(() => {
    if (
      !notification ||
      notification.type !== "success"
    ) {
      return;
    }

    const timeout = window.setTimeout(
      () => {
        setNotification(null);
      },
      4500,
    );

    return () => {
      window.clearTimeout(timeout);
    };
  }, [notification]);

  /* ==========================================================
     SECTION 11 - Update Both Preference States
     ========================================================== */

  const replacePreferences = useCallback(
    (preferences: DashboardPreferences) => {
      savedRef.current = preferences;

      draftRef.current = preferences;

      setSavedPreferences(preferences);

      setDraftPreferences(preferences);

      setExternalPreferences(null);
    },
    [],
  );

  /* ==========================================================
     SECTION 12 - Cross-Tab Synchronization
     ========================================================== */

  useEffect(() => {
    const unsubscribe =
      subscribeToPreferenceChanges(
        (nextPreferences) => {
          const currentSaved =
            savedRef.current;

          const currentDraft =
            draftRef.current;

          if (
            preferencesAreEqual(
              currentDraft,
              nextPreferences,
            )
          ) {
            replacePreferences(
              nextPreferences,
            );

            return;
          }

          if (
            preferencesAreEqual(
              currentSaved,
              nextPreferences,
            )
          ) {
            setExternalPreferences(null);

            return;
          }

          const hasUnsavedChanges =
            !preferencesAreEqual(
              currentSaved,
              currentDraft,
            );

          if (hasUnsavedChanges) {
            setExternalPreferences(
              nextPreferences,
            );

            return;
          }

          replacePreferences(
            nextPreferences,
          );

          notify(
            "success",
            "Preferences updated from another browser tab.",
          );
        },
      );

    return () => {
      unsubscribe();
    };
  }, [
    notify,
    replacePreferences,
  ]);

  /* ==========================================================
     SECTION 13 - Browser Refresh Protection
     ========================================================== */

  useEffect(() => {
    if (!dirty) {
      return;
    }

    function handleBeforeUnload(
      event: BeforeUnloadEvent,
    ) {
      event.preventDefault();

      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload,
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload,
      );
    };
  }, [dirty]);

  /* ==========================================================
     SECTION 14 - Category Navigation
     ========================================================== */

  const handleCategoryChange =
    useCallback(
      (category: SettingsCategory) => {
        if (
          saving ||
          category === activeCategory
        ) {
          return;
        }

        setActiveCategory(category);

        clearNotification();
      },
      [
        saving,
        activeCategory,
        clearNotification,
      ],
    );

  /* ==========================================================
     SECTION 15 - Draft Preference Updates
     ========================================================== */

  const handlePreferenceChange =
    useCallback(
      (
        nextPreferences: DashboardPreferences,
      ) => {
        if (saving) {
          return;
        }

        draftRef.current =
          nextPreferences;

        setDraftPreferences(
          nextPreferences,
        );

        clearNotification();
      },
      [
        saving,
        clearNotification,
      ],
    );

  /* ==========================================================
     SECTION 16 - Save Preferences
     ========================================================== */

  const handleSave = useCallback(() => {
    if (
      saving ||
      !dirty ||
      hasExternalConflict
    ) {
      return;
    }

    setSaving(true);

    clearNotification();

    try {
      const latestPreferences =
        loadPreferences();

      if (
        !preferencesAreEqual(
          latestPreferences,
          savedRef.current,
        )
      ) {
        setExternalPreferences(
          latestPreferences,
        );

        return;
      }

      const result =
        savePreferences(
          draftRef.current,
        );

      if (!result.success) {
        notify(
          "error",
          result.message ||
            "Unable to save your preferences.",
        );

        return;
      }

      replacePreferences(
        result.preferences,
      );

      notify(
        "success",
        "Your preferences have been saved successfully.",
      );
    } catch {
      notify(
        "error",
        "Unable to save preferences. Check your browser storage settings and try again.",
      );
    } finally {
      setSaving(false);
    }
  }, [
    saving,
    dirty,
    hasExternalConflict,
    clearNotification,
    notify,
    replacePreferences,
  ]);

  /* ==========================================================
     SECTION 17 - Cancel Unsaved Changes
     ========================================================== */

  const handleCancel = useCallback(() => {
    if (saving) {
      return;
    }

    const latestPreferences =
      loadPreferences();

    replacePreferences(
      latestPreferences,
    );

    notify(
      "success",
      "Unsaved changes have been discarded.",
    );
  }, [
    saving,
    notify,
    replacePreferences,
  ]);

  /* ==========================================================
     SECTION 18 - Restore Current Category Defaults
     ========================================================== */

  const handleRestoreDefaults =
    useCallback(() => {
      if (
        saving ||
        !isEditableCategory(activeCategory)
      ) {
        return;
      }

      const updatedPreferences =
        restoreCategoryDefaults(
          activeCategory,
          draftRef.current,
        );

      if (
        preferencesAreEqual(
          updatedPreferences,
          draftRef.current,
        )
      ) {
        notify(
          "success",
          `${CATEGORY_LABELS[activeCategory]} already uses the default values.`,
        );

        return;
      }

      draftRef.current =
        updatedPreferences;

      setDraftPreferences(
        updatedPreferences,
      );

      notify(
        "warning",
        `${CATEGORY_LABELS[activeCategory]} defaults have been restored. Save changes to apply them.`,
      );
    }, [
      saving,
      activeCategory,
      notify,
    ]);

  /* ==========================================================
     SECTION 19 - Reset All Saved Preferences
     ========================================================== */

  const handleResetAllPreferences =
    useCallback((): boolean => {
      if (saving) {
        return false;
      }

      setSaving(true);

      clearNotification();

      try {
        const result =
          resetPreferences();

        if (!result.success) {
          notify(
            "error",
            result.message ||
              "Unable to reset your preferences.",
          );

          return false;
        }

        replacePreferences(
          result.preferences,
        );

        notify(
          "success",
          "All dashboard preferences have been reset successfully.",
        );

        return true;
      } catch {
        notify(
          "error",
          "Unable to reset preferences. Check your browser storage settings.",
        );

        return false;
      } finally {
        setSaving(false);
      }
    }, [
      saving,
      clearNotification,
      notify,
      replacePreferences,
    ]);

  /* ==========================================================
     SECTION 20 - External Change Resolution
     ========================================================== */

  const handleLoadLatestPreferences =
    useCallback(() => {
      const latestPreferences =
        loadPreferences();

      replacePreferences(
        latestPreferences,
      );

      notify(
        "success",
        "The latest saved preferences have been loaded.",
      );
    }, [
      notify,
      replacePreferences,
    ]);

  const handleKeepCurrentChanges =
    useCallback(() => {
      if (!externalPreferences) {
        return;
      }

      savedRef.current =
        externalPreferences;

      setSavedPreferences(
        externalPreferences,
      );

      setExternalPreferences(null);

      notify(
        "warning",
        "Your changes have been retained. Save changes to replace the latest saved preferences.",
      );
    }, [
      externalPreferences,
      notify,
    ]);

  /* ==========================================================
     SECTION 21 - Render Selected Settings Category
     ========================================================== */

  function renderCategory() {
    switch (activeCategory) {
      case "profile":
        return (
          <ProfileSettings
            preview={preview}
            active={active}
            profile={null}
          />
        );

      case "general":
        return (
          <GeneralSettings
            preferences={draftPreferences}
            onChange={handlePreferenceChange}
            disabled={saving}
          />
        );

      case "appearance":
        return (
          <AppearanceSettings
            preferences={draftPreferences}
            onChange={handlePreferenceChange}
            disabled={saving}
          />
        );

      case "reports":
        return (
          <ReportPreferences
            preferences={draftPreferences}
            onChange={handlePreferenceChange}
            disabled={saving}
          />
        );

      case "privacy":
        return (
          <PrivacySecurity
            preview={preview}
            active={active}
            reports={reports}
            generation={generation}
            recommendations={false}
            onEndSession={end}
            onResetPreferences={
              handleResetAllPreferences
            }
            disabled={saving}
            {...(
              preview
                ? {
                    sessionDurationMinutes: 30,
                  }
                : {}
            )}
          />
        );

      case "about":
        return (
          <AboutSettings />
        );

      default:
        return (
          <GeneralSettings
            preferences={draftPreferences}
            onChange={handlePreferenceChange}
            disabled={saving}
          />
        );
    }
  }

  /* ==========================================================
     SECTION 22 - Main Settings Layout
     ========================================================== */

  return (
    <div
      className="
        mx-auto w-full
        max-w-[1600px]
        space-y-6
      "
    >
      {/* =====================================================
          Header
          ===================================================== */}

      <header
        className="
          flex flex-col gap-4
          sm:flex-row
          sm:items-center
          sm:justify-between
        "
      >
        <div
          className="
            flex min-w-0
            items-center gap-4
          "
        >
          <div
            className="
              flex h-12 w-12
              shrink-0 items-center
              justify-center rounded-xl
              border border-teal-100
              bg-teal-50 text-teal-700
            "
          >
            <Settings2
              size={24}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <h1
              className="
                text-2xl font-semibold
                tracking-tight
                text-slate-900
              "
            >
              Settings
            </h1>

            <p
              className="
                mt-1 text-sm
                leading-6 text-slate-500
              "
            >
              Manage your profile, dashboard
              preferences and application settings.
            </p>
          </div>
        </div>

        {dirty && (
          <div
            role="status"
            className="
              inline-flex w-fit
              shrink-0 items-center gap-2
              rounded-full border
              border-amber-200
              bg-amber-50
              px-3 py-1.5
              text-xs font-medium
              text-amber-800
            "
          >
            <span
              className="
                h-2 w-2 rounded-full
                bg-amber-500
              "
              aria-hidden="true"
            />

            Unsaved changes
          </div>
        )}
      </header>

      {/* =====================================================
          Notification Banner
          ===================================================== */}

      {notification && (
        <NotificationBanner
          notification={notification}
          onDismiss={clearNotification}
        />
      )}

      {/* =====================================================
          Cross-Tab Conflict Banner
          ===================================================== */}

      {hasExternalConflict && (
        <PreferenceConflict
          onReload={
            handleLoadLatestPreferences
          }
          onKeep={
            handleKeepCurrentChanges
          }
        />
      )}

      {/* =====================================================
          Main Settings Workspace
          ===================================================== */}

      <div
        className="
          flex min-h-[600px]
          min-w-0 flex-col
          overflow-hidden
          rounded-2xl border
          border-slate-200
          bg-white
          shadow-sm
          lg:flex-row
        "
      >
        {/* ===================================================
            Category Navigation
            =================================================== */}

        <SettingsNavigation
          activeCategory={activeCategory}
          onCategoryChange={
            handleCategoryChange
          }
          dirtyCategories={dirtyCategories}
          disabled={saving}
        />

        {/* ===================================================
            Settings Content
            =================================================== */}

        <div
          ref={contentRef}
          className="
            flex min-w-0 flex-1
            flex-col bg-white
          "
        >
          <div
            className="
              min-w-0 flex-1
              px-5 py-6
              sm:px-7 sm:py-7
              xl:px-9 xl:py-8
            "
          >
            <div
              className="
                w-full max-w-[1100px]
              "
            >
              {renderCategory()}
            </div>
          </div>

          {/* =================================================
              Preference Actions
              ================================================= */}

          {editable && (
            <div
              className="
                mt-auto
                border-t border-slate-200
                bg-white
                px-5 py-4
                sm:px-7
                xl:px-9
              "
            >
              <div
                className="
                  w-full max-w-[1100px]
                  space-y-3
                "
              >
                {dirtyCategories.length > 1 && (
                  <p
                    className="
                      text-xs leading-5
                      text-slate-500
                    "
                  >
                    Save changes and Cancel apply
                    to all edited categories.
                  </p>
                )}

                {dirtyCategories.length === 1 &&
                  !dirtyCategories.includes(
                    activeCategory,
                  ) && (
                    <p
                      className="
                        text-xs leading-5
                        text-slate-500
                      "
                    >
                      You have unsaved changes in{" "}
                      {dirtyCategories.map(
                        (category) =>
                          CATEGORY_LABELS[category],
                      ).join(", ")}
                      .
                    </p>
                  )}

                <SettingsActionBar
                  dirty={dirty}
                  saving={saving}
                  disabled={
                    saving ||
                    hasExternalConflict
                  }
                  onSave={handleSave}
                  onCancel={handleCancel}
                  onReset={
                    handleRestoreDefaults
                  }
                  saveLabel="Save changes"
                  resetLabel="Restore defaults"
                />

                <p
                  className="
                    text-xs leading-5
                    text-slate-500
                  "
                >
                  Preferences are saved in this
                  browser profile and apply to
                  supported dashboard features.
                </p>
              </div>
            </div>
          )}

          {/* =================================================
              Unsaved Changes on Read-Only Categories
              ================================================= */}

          {!editable && dirty && (
            <div
              className="
                flex flex-col gap-3
                border-t border-slate-200
                bg-slate-50
                px-5 py-4
                sm:flex-row
                sm:items-center
                sm:justify-between
                sm:px-7 xl:px-9
              "
            >
              <p
                className="
                  text-sm text-slate-600
                "
              >
                You have unsaved preferences
                in another settings category.
              </p>

              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  const category =
                    dirtyCategories[0];

                  if (category) {
                    handleCategoryChange(
                      category,
                    );
                  }
                }}
                className="
                  inline-flex w-fit
                  items-center justify-center
                  rounded-lg border
                  border-teal-200
                  bg-white px-4 py-2
                  text-sm font-medium
                  text-teal-700
                  transition-colors
                  hover:bg-teal-50
                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-teal-600
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                "
              >
                Review changes
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Uses the existing Settings route.
   - Preserves the existing App.tsx property contract.
   - General settings open by default.
   - Draft preferences survive category navigation.
   - Save commits all edited preference categories.
   - Cancel discards all pending changes.
   - Restore defaults affects the current category.
   - Privacy reset clears all saved preferences.
   - Cross-tab preference conflicts require resolution.
   - Browser refresh protection applies to unsaved changes.
   - Authentication remains controlled by the application.
   - Preferences cannot grant report or administrator access.
   - No authentication tokens are stored here.
   - No employee identity is fabricated.

   ============================================================ */