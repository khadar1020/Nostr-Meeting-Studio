import { GraphQLClient, gql } from "graphql-request";
import sanitizeHtml from "sanitize-html";
import type {
  MeetupEventPreview,
  MeetupGroupPreview,
  MeetupVenue,
} from "../shared/types.js";

interface MeetupPhoto {
  standardUrl: string;
}

interface MeetupEventNode {
  id: string;
  description: string;
  title: string;
  dateTime: string;
  endTime: string;
  eventUrl: string;
  howToFindUs: string;
  featuredEventPhoto: MeetupPhoto | null;
  venues: MeetupVenue[];
}

interface MeetupGroupNode {
  name: string;
  urlname: string;
  link: string;
  timezone: string;
  description: string;
  activeTopics: { name: string }[];
  events: {
    edges: Array<{
      node: MeetupEventNode;
    }>;
  };
}

interface MeetupResponse {
  groupByUrlname: MeetupGroupNode | null;
}

const meetupClient = new GraphQLClient("https://api.meetup.com/gql-ext");

const groupQuery = gql`
  query GetGroupEvents($urlname: String!) {
    groupByUrlname(urlname: $urlname) {
      name
      urlname
      link
      timezone
      description
      activeTopics {
        name
      }
      events {
        edges {
          node {
            id
            description
            title
            dateTime
            endTime
            eventUrl
            howToFindUs
            featuredEventPhoto {
              standardUrl
            }
            venues {
              id
              lat
              lon
              postalCode
              city
              state
              address
              country
            }
          }
        }
      }
    }
  }
`;

const cleanHtml = (html: string) =>
  sanitizeHtml(html || "", {
    allowedTags: [
      "a",
      "b",
      "blockquote",
      "br",
      "code",
      "em",
      "i",
      "li",
      "ol",
      "p",
      "strong",
      "ul",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
    },
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        target: "_blank",
        rel: "noreferrer noopener",
      }),
    },
  }).trim();

const htmlToText = (html: string) =>
  sanitizeHtml(html || "", {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/\s+/g, " ")
    .trim();

const slugifyTopic = (topic: string) =>
  topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const getLocation = (venues: MeetupVenue[]) => {
  const venue = venues[0];
  if (!venue) {
    return "Online / Venue TBA";
  }

  const parts = [venue.address, venue.city, venue.state].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Venue TBA";
};

const getEndUnix = (event: MeetupEventNode, startUnix: number) => {
  if (!event.endTime) {
    return startUnix + 2 * 60 * 60;
  }

  const parsed = Math.floor(new Date(event.endTime).getTime() / 1000);
  return Number.isFinite(parsed) ? parsed : startUnix + 2 * 60 * 60;
};

const buildDayTags = (startUnix: number, endUnix: number) => {
  const secondsPerDay = 86_400;
  const lastCoveredSecond = Math.max(startUnix, endUnix - 1);
  const startDay = Math.floor(startUnix / secondsPerDay);
  const endDay = Math.floor(lastCoveredSecond / secondsPerDay);

  const dayTags: string[][] = [];
  for (let day = startDay; day <= endDay; day += 1) {
    dayTags.push(["D", String(day)]);
  }

  return dayTags;
};

const buildTagPreview = (
  event: MeetupEventNode,
  group: MeetupGroupNode,
  startUnix: number,
  endUnix: number,
  location: string,
) => {
  const calendarId = `meetup-${group.urlname}-${event.id}`;
  const tags: string[][] = [
    ["d", calendarId],
    ["title", event.title],
    ["start", String(startUnix)],
    ["end", String(endUnix)],
    ["start_tzid", group.timezone],
    ["end_tzid", group.timezone],
    ["location", location],
    ["r", event.eventUrl],
    ["r", group.link],
    ["t", "meetup"],
    ["t", slugifyTopic(group.urlname)],
  ];

  if (event.howToFindUs) {
    tags.push(["summary", event.howToFindUs]);
  }

  if (event.featuredEventPhoto?.standardUrl) {
    tags.push(["image", event.featuredEventPhoto.standardUrl]);
  }

  for (const topic of group.activeTopics) {
    const normalized = slugifyTopic(topic.name);
    if (normalized) {
      tags.push(["t", normalized]);
    }
  }

  return [...tags, ...buildDayTags(startUnix, endUnix)];
};

const buildEventPreview = (
  event: MeetupEventNode,
  group: MeetupGroupNode,
): MeetupEventPreview => {
  const startUnix = Math.floor(new Date(event.dateTime).getTime() / 1000);
  const endUnix = getEndUnix(event, startUnix);
  const location = getLocation(event.venues);
  const descriptionHtml = cleanHtml(event.description);
  const descriptionText = htmlToText(event.description);

  return {
    id: event.id,
    calendarId: `meetup-${group.urlname}-${event.id}`,
    title: event.title,
    descriptionHtml,
    descriptionText,
    startUnix,
    endUnix,
    startIso: new Date(startUnix * 1000).toISOString(),
    endIso: new Date(endUnix * 1000).toISOString(),
    meetupUrl: event.eventUrl,
    location,
    howToFindUs: event.howToFindUs || "",
    imageUrl: event.featuredEventPhoto?.standardUrl ?? null,
    topics: group.activeTopics.map((topic) => topic.name),
    tagPreview: buildTagPreview(event, group, startUnix, endUnix, location),
  };
};

export const normalizeGroupInput = (value: string) => {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("meetup.com")) {
      return url.pathname.split("/").filter(Boolean)[0] ?? "";
    }
  } catch {
    return trimmed.replace(/^@/, "");
  }

  return trimmed.replace(/^@/, "");
};

export async function fetchMeetupGroup(
  urlnameOrUrl: string,
): Promise<MeetupGroupPreview> {
  const urlname = normalizeGroupInput(urlnameOrUrl);
  if (!urlname) {
    throw new Error("Enter a Meetup group URL name or full Meetup URL.");
  }

  const response = await meetupClient.request<MeetupResponse>(groupQuery, {
    urlname,
  });

  if (!response.groupByUrlname) {
    throw new Error(`Meetup group "${urlname}" was not found.`);
  }

  const group = response.groupByUrlname;

  return {
    name: group.name,
    urlname: group.urlname,
    descriptionHtml: cleanHtml(group.description),
    descriptionText: htmlToText(group.description),
    link: group.link,
    timezone: group.timezone,
    activeTopics: group.activeTopics.map((topic) => topic.name),
    events: group.events.edges.map(({ node }) => buildEventPreview(node, group)),
  };
}
