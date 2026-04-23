export interface MeetupVenue {
  id: string;
  lat: number;
  lon: number;
  postalCode: string;
  city: string;
  state: string;
  address: string;
  country: string;
}

export interface MeetupEventPreview {
  id: string;
  calendarId: string;
  title: string;
  descriptionHtml: string;
  descriptionText: string;
  startUnix: number;
  endUnix: number;
  startIso: string;
  endIso: string;
  meetupUrl: string;
  location: string;
  howToFindUs: string;
  imageUrl: string | null;
  topics: string[];
  tagPreview: string[][];
}

export interface MeetupGroupPreview {
  name: string;
  urlname: string;
  descriptionHtml: string;
  descriptionText: string;
  link: string;
  timezone: string;
  activeTopics: string[];
  events: MeetupEventPreview[];
}

export interface PreviewResponse {
  group: MeetupGroupPreview;
  generatedAt: string;
  defaultRelays: string[];
}

export interface RelayPublishResult {
  relay: string;
  status: "ok" | "error";
  message: string;
}

export interface PublishedEventResult {
  calendarId: string;
  title: string;
  nostrEventId: string;
  relayResults: RelayPublishResult[];
}

export interface PublishResponse extends PreviewResponse {
  npub: string;
  signerType: "nsec" | "bunker";
  relays: string[];
  publishedEvents: PublishedEventResult[];
}
