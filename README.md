# Nostr Meeting Studio

Nostr Meeting Studio is a web app for turning public Meetup.com events into Nostr NIP-52 calendar events.

This project gives you:

- a local web interface for previewing a Meetup group
- a publish flow for sending events to your chosen relays
- support for `nsec` keys and `bunker://` remote signers
- a simpler workflow for organizers and community builders

## Frontend Preview

The app now includes a visual interface for previewing Meetup groups and publishing them to Nostr without relying on a CLI-only flow.

### Home Screen

![Nostr Meeting Studio home screen](assets/readme/frontend-home-main.png)

### Group Preview Screen

![Nostr Meeting Studio meetup preview screen](assets/readme/frontend-preview.png)

## What It Does

Nostr Meeting Studio helps organizers and community builders move event information from a closed platform into an open protocol.

- Fetches public Meetup group details and upcoming event data
- Normalizes that data into NIP-52 calendar events for Nostr
- Lets you review the group, tags, and publishing inputs before sending anything
- Supports both local `nsec` signing and `bunker://` remote signing
- Publishes the final calendar events to the relays you choose

In practice, that means one organizer can keep using Meetup for discovery while also reaching people who follow events through Nostr.

## How It Helps Society

This project is small, but the idea behind it is useful:

- It reduces platform silos by letting public event information travel into open networks
- It helps local communities stay discoverable even if people do not use the same apps
- It gives organizers a simpler way to share meetups with privacy-conscious and open-protocol communities
- It makes community coordination more resilient by publishing events in an interoperable format
- It lowers the barrier for non-technical users by giving them a frontend instead of a terminal-only tool

For Bitcoin, Nostr, open-source, education, and local civic groups, that can mean broader reach, better continuity, and less dependence on a single company-controlled platform.

## Stack

- React + Vite frontend
- Express + TypeScript API
- Meetup GraphQL fetcher
- Nostr publish flow using `nostr-tools`

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Production Build

```bash
npm run build
npm start
```

The server runs on `PORT`, defaulting to `8787`.

## Publish Flow

1. Paste a Meetup URL or Meetup slug.
2. Preview the upcoming events.
3. Add your signer: `nsec1...` or `bunker://...`
4. Add one or more relay URLs.
5. Publish the generated NIP-52 calendar events.

## Example Meetup Group Inputs

You can paste either a full Meetup URL or just the group slug.

Examples:

- `kansas-city-bitcoin-meetup-group`
- `austin-bitdevs`
- `miami-bitcoiners`
- `london-bitcoin-devs`
- `seattle-bitcoin-and-nostr`
- `open-source-builders-club`
- `decentralized-social-meetup`
- `bitcoin-education-hub`

Full URL example:

```text
https://www.meetup.com/kansas-city-bitcoin-meetup-group/
```

## Environment

Create a local `.env` file if you want to prefill relays:

```bash
PORT=8787
NOSTR_RELAYS=wss://relay.example.com,wss://relay2.example.com
```

## Notes

- The app is meant to be run locally when using raw `nsec` secrets.
- Meetup descriptions are normalized into cleaner text before publishing.
- Calendar events are published as kind `31923` entries for NIP-52 time-based calendar events.
