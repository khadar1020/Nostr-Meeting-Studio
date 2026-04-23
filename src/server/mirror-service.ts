import type {
  MeetupEventPreview,
  PreviewResponse,
  PublishResponse,
} from "../shared/types.js";
import { fetchMeetupGroup } from "./meetup.js";
import {
  createNpub,
  createSigner,
  publishToRelays,
  resolveRelayList,
} from "./nostr.js";

const buildUnsignedCalendarEvent = (event: MeetupEventPreview) => ({
  kind: 31923,
  created_at: Math.floor(Date.now() / 1000),
  content: event.descriptionText,
  tags: event.tagPreview,
});

export async function previewMeetupGroup(
  urlnameOrUrl: string,
): Promise<PreviewResponse> {
  const group = await fetchMeetupGroup(urlnameOrUrl);

  return {
    group,
    generatedAt: new Date().toISOString(),
    defaultRelays: resolveRelayList(),
  };
}

export async function publishMeetupGroup(input: {
  urlnameOrUrl: string;
  signer: string;
  relays?: string | string[];
}): Promise<PublishResponse> {
  const relays = resolveRelayList(input.relays);
  if (relays.length === 0) {
    throw new Error(
      "Add at least one valid ws:// or wss:// relay before publishing.",
    );
  }

  const preview = await previewMeetupGroup(input.urlnameOrUrl);
  const signer = await createSigner(input.signer);

  try {
    const publicKey = await signer.getPublicKey();
    const npub = createNpub(publicKey);
    const publishedEvents = [];

    for (const event of preview.group.events) {
      const signedEvent = await signer.signEvent(buildUnsignedCalendarEvent(event));
      const relayResults = await publishToRelays(relays, signedEvent);

      publishedEvents.push({
        calendarId: event.calendarId,
        title: event.title,
        nostrEventId: signedEvent.id,
        relayResults,
      });
    }

    return {
      ...preview,
      npub,
      signerType: signer.type,
      relays,
      publishedEvents,
    };
  } finally {
    await signer.close?.();
  }
}
