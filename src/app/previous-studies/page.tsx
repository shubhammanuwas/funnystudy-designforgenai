import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signOut } from "@/app/profile-actions";
import { AccountMenu } from "@/components/AccountMenu";
import { LocalDateTime } from "@/components/LocalDateTime";
import {
  fetchPublicPastStudyIdentities,
  type StudyRow,
} from "@/lib/studies";
import { createClient } from "@/lib/supabase/server";
import {
  fetchStudyParticipations,
  isStudyCompleted,
  type StudyParticipation,
} from "@/lib/study-participation";

export default async function PreviousStudiesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { studies, error } = await fetchPublicPastStudyIdentities(supabase);
  if (error) {
    console.error("[PreviousStudiesPage] load previous studies failed", error);
    return <PreviousStudiesErrorState email={user.email} />;
  }
  const { participations, error: participationError } = await fetchStudyParticipations(
    supabase,
    user.id,
    studies.map((study) => study.id)
  );
  if (participationError) {
    console.error("[PreviousStudiesPage] load study progress failed", participationError);
    return <PreviousStudiesErrorState email={user.email} />;
  }
  const participationByStudyId = new Map(
    participations.map((participation) => [participation.study_id, participation])
  );

  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", user.id)
    .maybeSingle();
  const displayName = [profile?.first_name, profile?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim() || user.email || "your account";

  return (
    <div className="relative flex h-[100svh] min-h-[100svh] flex-col overflow-hidden px-4 pt-5 pb-24 text-[var(--foreground)] sm:px-6 sm:pt-8">
      <main className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-y-auto overscroll-contain p-1">
        <Link
          href="/"
          className="mb-5 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-strong)]"
        >
          <ArrowLeftIcon aria-hidden className="h-5 w-5" />
          Back to studies
        </Link>
        <header className="mb-6 space-y-2 sm:mb-8">
          <h1 className="text-3xl font-bold sm:text-4xl">Previous studies</h1>
          <p className="text-sm text-[var(--muted)] sm:text-base">
            Take or resume any unfinished ended public study, view saved results,
            or browse captions and update your own heart responses. Saved
            completion stats remain unchanged.
          </p>
        </header>

        {studies.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-center sm:p-8">
            <h2 className="text-xl font-semibold">No previous studies found</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Ended public studies will appear here.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {studies.map((study) => (
              <li key={study.id}>
                <PastStudyCard
                  study={study}
                  participation={participationByStudyId.get(study.id) ?? null}
                />
              </li>
            ))}
          </ul>
        )}
      </main>
      <AccountMenu
        displayName={displayName}
        email={user.email}
        signOutAction={signOut}
      />
    </div>
  );
}

function PreviousStudiesErrorState({ email }: { email?: string }) {
  return (
    <div className="relative flex h-[100svh] min-h-[100svh] flex-col overflow-hidden px-4 pt-5 pb-24 text-[var(--foreground)] sm:px-6 sm:pt-8">
      <main className="relative mx-auto flex min-h-0 w-full max-w-3xl flex-1 items-center justify-center">
        <section
          role="alert"
          className="glass-panel w-full max-w-lg rounded-2xl p-6 text-center sm:p-8"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--error-text)]">
            Temporary loading problem
          </p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
            We couldn&apos;t load previous studies
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
            The study history service did not respond. Please try again in a
            moment.
          </p>
          <Link
            href="/previous-studies"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[var(--accent-contrast)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-strong)]"
          >
            Try again
          </Link>
        </section>
      </main>
      <AccountMenu
        displayName={email ?? "your account"}
        email={email}
        signOutAction={signOut}
      />
    </div>
  );
}

function PastStudyCard({
  participation,
  study,
}: {
  participation: StudyParticipation | null;
  study: StudyRow;
}) {
  const isCompleted = isStudyCompleted(participation);
  const hasStarted = Boolean(participation?.started_at);
  const studyActionLabel = isCompleted
    ? "View results"
    : hasStarted
      ? "Resume study"
      : "Take study";

  return (
    <article className="glass-panel rounded-2xl p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <h2 className="text-lg font-semibold sm:text-xl">Study {study.id}</h2>
          <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-sm leading-6 text-[var(--muted)]">
            <span>Ended</span>
            <span>{study.end_datetime_utc ? <LocalDateTime value={study.end_datetime_utc} /> : "Unknown"}</span>
          </p>
          <p className="text-sm text-[var(--muted)]">
            {isCompleted ? "Completed" : hasStarted ? "In progress" : "Not started"}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          href={`/study/${study.id}`}
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-contrast)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-strong)]"
        >
          {studyActionLabel}
        </Link>
        <Link
          href={`/previous-studies/${study.id}`}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--panel-border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-strong)]"
        >
          Browse captions
        </Link>
      </div>
    </article>
  );
}
