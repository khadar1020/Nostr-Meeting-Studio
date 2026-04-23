import { useMemo, useState } from "react";
import type {
  MeetupEventPreview,
  MeetupGroupPreview,
  PreviewResponse,
  PublishResponse,
  RelayPublishResult,
} from "../shared/types";

const formatLocal = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

const aggregateRelayResults = (results: RelayPublishResult[]) => {
  const successCount = results.filter((result) => result.status === "ok").length;
  return `${successCount}/${results.length} relays accepted`;
};

const getEmptyMessage = (group?: MeetupGroupPreview) => {
  if (!group) {
    return "Paste a Meetup group URL or slug to start previewing.";
  }

  if (group.events.length === 0) {
    return "This group is reachable, but there are no upcoming events to publish right now.";
  }

  return "";
};

export default function App() {
  const [urlnameOrUrl, setUrlnameOrUrl] = useState("");
  const [signer, setSigner] = useState("");
  const [relayInput, setRelayInput] = useState("");
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [publishResult, setPublishResult] = useState<PublishResponse | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [error, setError] = useState("");

  const effectiveRelays = useMemo(() => {
    const manual = relayInput
      .split(/[,\n]/)
      .map((value) => value.trim())
      .filter(Boolean);

    if (manual.length > 0) {
      return manual;
    }

    return preview?.defaultRelays ?? [];
  }, [preview?.defaultRelays, relayInput]);

  const fetchJson = async <T,>(endpoint: string, body: Record<string, unknown>) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const payload = (await response.json()) as T & { error?: string };
    if (!response.ok) {
      throw new Error(payload.error || "Request failed.");
    }

    return payload as T;
  };

  const handlePreview = async () => {
    setIsPreviewing(true);
    setError("");
    setPublishResult(null);

    try {
      const nextPreview = await fetchJson<PreviewResponse>("/api/preview", {
        urlnameOrUrl,
      });
      setPreview(nextPreview);

      if (!relayInput && nextPreview.defaultRelays.length > 0) {
        setRelayInput(nextPreview.defaultRelays.join("\n"));
      }
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    } finally {
      setIsPreviewing(false);
    }
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    setError("");

    try {
      const nextPublishResult = await fetchJson<PublishResponse>("/api/publish", {
        urlnameOrUrl,
        signer,
        relays: effectiveRelays,
      });

      setPreview(nextPublishResult);
      setPublishResult(nextPublishResult);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    } finally {
      setIsPublishing(false);
    }
  };

  const emptyMessage = getEmptyMessage(preview?.group);
  const eventCount = preview?.group.events.length ?? 0;
  const relayCount = effectiveRelays.length;

  return (
    <div className="page-shell">
      <div className="page-glow page-glow-left" />
      <div className="page-glow page-glow-right" />

      <main className="layout">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Meetup to Nostr publishing</p>
            <h1>Nostr Meeting Studio</h1>
            <p className="hero-text">
              Preview a Meetup group, inspect the event payloads, and publish
              them as NIP-52 calendar events.
            </p>

            <div className="hero-metrics">
              <article className="metric-card">
                <span className="metric-label">Upcoming events</span>
                <strong>{eventCount}</strong>
              </article>
              <article className="metric-card">
                <span className="metric-label">Relay targets</span>
                <strong>{relayCount}</strong>
              </article>
              <article className="metric-card">
                <span className="metric-label">Signing mode</span>
                <strong>{publishResult?.signerType ?? "Preview"}</strong>
              </article>
            </div>
          </div>

          <div className="hero-orbit">
            <div className="orbit-card orbit-card-primary">
              <span>1</span>
              Fetch Meetup group
            </div>
            <div className="orbit-card orbit-card-secondary">
              <span>2</span>
              Preview calendar tags
            </div>
            <div className="orbit-card orbit-card-tertiary">
              <span>3</span>
              Publish to relays
            </div>
          </div>
        </section>

        <section className="workspace">
          <aside className="control-panel">
            <div className="panel-header">
              <h2>Control Deck</h2>
              <p>Nothing is stored. Keys are used only for the publish request.</p>
            </div>

            <label className="field">
              <span>Meetup URL or slug</span>
              <input
                value={urlnameOrUrl}
                onChange={(event) => setUrlnameOrUrl(event.target.value)}
                placeholder="https://www.meetup.com/your-group/ or your-group"
              />
            </label>

            <label className="field">
              <span>Nostr signer</span>
              <textarea
                value={signer}
                onChange={(event) => setSigner(event.target.value)}
                placeholder="nsec1... or bunker://..."
                rows={4}
              />
            </label>

            <label className="field">
              <span>Relay list</span>
              <textarea
                value={relayInput}
                onChange={(event) => setRelayInput(event.target.value)}
                placeholder={"wss://relay.example.com\nwss://relay2.example.com"}
                rows={5}
              />
            </label>

            <div className="button-row">
              <button
                className="button button-ghost"
                type="button"
                onClick={handlePreview}
                disabled={isPreviewing || isPublishing}
              >
                {isPreviewing ? "Previewing..." : "Preview Group"}
              </button>
              <button
                className="button button-solid"
                type="button"
                onClick={handlePublish}
                disabled={isPreviewing || isPublishing || !urlnameOrUrl || !signer}
              >
                {isPublishing ? "Publishing..." : "Publish to Nostr"}
              </button>
            </div>

            <div className="safety-note">
              <strong>Security note</strong>
              <p>
                Run this locally. If you deploy it publicly, do not expose raw
                nsec keys to untrusted hosting.
              </p>
            </div>

            {error ? <div className="alert error-alert">{error}</div> : null}

            {publishResult ? (
              <div className="alert success-alert">
                Published as <code>{publishResult.npub}</code>
              </div>
            ) : null}
          </aside>

          <section className="preview-panel">
            {preview?.group ? (
              <>
                <div className="group-summary">
                  <div>
                    <p className="eyebrow">Preview</p>
                    <h2>{preview.group.name}</h2>
                    <p className="group-meta">
                      {preview.group.urlname} • {preview.group.timezone}
                    </p>
                  </div>
                  <a href={preview.group.link} target="_blank" rel="noreferrer">
                    Open Meetup Page
                  </a>
                </div>

                <div className="topic-row">
                  {preview.group.activeTopics.map((topic) => (
                    <span key={topic} className="topic-chip">
                      {topic}
                    </span>
                  ))}
                </div>

                {preview.group.descriptionText ? (
                  <p className="group-description">{preview.group.descriptionText}</p>
                ) : null}

                <div className="event-list">
                  {preview.group.events.map((event) => {
                    const published = publishResult?.publishedEvents.find(
                      (publishedEvent) =>
                        publishedEvent.calendarId === event.calendarId,
                    );

                    return (
                      <EventCard
                        key={event.calendarId}
                        event={event}
                        publishedSummary={published}
                      />
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="empty-state">
                <h2>Publish community events with confidence.</h2>
                <p>
                  {emptyMessage ||
                    "Use the control deck to pull a Meetup group into a publish-ready preview."}
                </p>
              </div>
            )}
          </section>
        </section>
      </main>
    </div>
  );
}

function EventCard({
  event,
  publishedSummary,
}: {
  event: MeetupEventPreview;
  publishedSummary?: PublishResponse["publishedEvents"][number];
}) {
  return (
    <article className="event-card">
      <div className="event-topline">
        <p className="event-time">{formatLocal(event.startIso)}</p>
        <span className="event-badge">{event.tagPreview.length} tags</span>
      </div>

      <div className="event-header">
        <div>
          <h3>{event.title}</h3>
          <p className="event-location">{event.location}</p>
        </div>
        {event.imageUrl ? (
          <img src={event.imageUrl} alt={event.title} className="event-image" />
        ) : (
          <div className="event-image event-image-placeholder">No cover</div>
        )}
      </div>

      <p className="event-copy">
        {event.descriptionText || "No description is available for this event yet."}
      </p>

      {event.howToFindUs ? (
        <div className="event-inline-note">
          <strong>Directions</strong>
          <p>{event.howToFindUs}</p>
        </div>
      ) : null}

      <div className="topic-row">
        {event.topics.slice(0, 5).map((topic) => (
          <span key={topic} className="topic-chip topic-chip-soft">
            {topic}
          </span>
        ))}
      </div>

      <div className="tag-grid">
        {event.tagPreview.slice(0, 8).map((tag, index) => (
          <code key={`${tag[0]}-${index}`} className="tag-pill">
            {tag[0]}:{tag[1]}
          </code>
        ))}
      </div>

      <div className="event-footer">
        <a href={event.meetupUrl} target="_blank" rel="noreferrer">
          Original event
        </a>

        {publishedSummary ? (
          <div className="publish-summary">
            <span>{aggregateRelayResults(publishedSummary.relayResults)}</span>
            <code>{publishedSummary.nostrEventId}</code>
          </div>
        ) : null}
      </div>
    </article>
  );
}
