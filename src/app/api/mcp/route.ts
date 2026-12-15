import { NextResponse } from "next/server";
import { apiError, authenticateApiRequest } from "@/lib/api/http";
import {
  ApiError, addClosure, addEvent, createBlock, deleteBlock, getBlock, getProfile, listBlocks,
  removeClosures, removeEvents, reorderBlocks, updateBlock, updateProfile, BLOCK_TYPES, type ApiActor,
} from "@/lib/api/blocks";
import { hasScope, type ApiScope } from "@/lib/api/scopes";

/**
 * MCP server (Premium) — lets an AI agent (Claude, ChatGPT, Cursor…) read and
 * update the owner's page: "add our concert on the 12th", "we're closed from
 * Aug 1 to 15", "update my bio".
 *
 * Streamable HTTP transport, stateless: each POST carries one JSON-RPC message
 * (or a batch) and gets a JSON answer. Authenticated with a personal API key
 * (Authorization: Bearer lk_…), same rate limit as the REST API.
 */

const SERVER_INFO = { name: "liens.app", version: "1.0.0" };
const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

const INSTRUCTIONS =
  "Tools to read and update the user's liens.app page (a link-in-bio page). " +
  "Call get_page first to see the profile and the blocks with their ids. " +
  "Dates are YYYY-MM-DD and times HH:MM (24 h) in the business time zone. " +
  "Changes are public immediately: confirm with the user before deleting anything.";

const str = (description: string) => ({ type: "string", description });
const date = (description: string) => ({ type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description });
const blockId = { block_id: str("Id of the block (from get_page or list_blocks)") };
const dayHours = {
  type: "object",
  properties: {
    closed: { type: "boolean", description: "true if closed all day" },
    slots: {
      type: "array",
      maxItems: 4,
      description: "Opening slots, e.g. [{open:'12:00',close:'14:30'},{open:'19:00',close:'23:00'}]. A close earlier than open ends after midnight.",
      items: { type: "object", properties: { open: str("HH:MM"), close: str("HH:MM") }, required: ["open", "close"] },
    },
  },
  required: ["closed"],
};
const blockFields = {
  title: str("Title shown on the page"),
  url: str("Target URL (link, booking, review and payment blocks only)"),
  enabled: { type: "boolean", description: "false hides the block" },
  startsAt: { type: ["string", "null"], description: "ISO 8601 date-time: the block shows from then (null to clear)" },
  endsAt: { type: ["string", "null"], description: "ISO 8601 date-time: the block hides after then (null to clear)" },
  data: { type: "object", description: "Block content, merged into the current one. hours: {hours[7], timezone, closures[]}; events: {events[]}; menu: {sections[], note}; text: {content}; link: {description, featured} (featured: true = highlighted button in inverted theme colours, 2 per page max); contact: {contact:{name, organization, jobTitle, phone, email, website}, quickActions} (quickActions: true shows 'Call' and 'Write' buttons); booking: {display: button|embed, mobile: same|link} (mobile 'link' opens the booking page directly on phones instead of the inline agenda); socials: {socials: {instagram: url, …}, monochrome}; address: {address:{line1, line2, postalCode, city, country, phone}}; separator: {columns: 1|2|3}; others: as returned by get_block. Keys a block type doesn't use are ignored; a media file can only be sent from the dashboard." },
};

const TOOLS = [
  {
    name: "get_page",
    description: "Profile (name, tagline, bio, public URL) and every block of the page, in display order, with their ids and content.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "update_profile",
    description: "Change the display name, tagline, bio (Markdown) and/or legal notice (French 'mentions légales') of the page.",
    inputSchema: {
      type: "object",
      properties: {
        displayName: str("Name shown at the top"),
        tagline: str("Short line under the name"),
        bio: str("Biography, Markdown allowed"),
        legalNotice: {
          type: "object",
          description: "Legal notice, merged into the current one; published at <page>/mentions-legales and linked at the bottom once `name` is set. Empty every field to remove it. The host part is added automatically.",
          properties: {
            name: str("Person or company name"),
            legalForm: str("Legal form and capital, e.g. 'SASU au capital de 1 000 €' or 'Entrepreneur individuel'"),
            address: str("Postal address (registered office)"),
            registration: str("SIRET / RCS / RM number"),
            vat: str("Intra-EU VAT number, optional"),
            director: str("Publication director (defaults to the name)"),
            email: str("Contact email"),
            phone: str("Contact phone"),
            extra: str("Anything else: regulated profession, professional body, insurance…"),
          },
        },
      },
    },
  },
  {
    name: "list_blocks",
    description: "Blocks of the page, optionally only one type.",
    inputSchema: { type: "object", properties: { type: { type: "string", enum: BLOCK_TYPES } } },
  },
  {
    name: "get_block",
    description: "One block with its full content.",
    inputSchema: { type: "object", properties: blockId, required: ["block_id"] },
  },
  {
    name: "create_block",
    description: "Add a block at the end of the page (link, text, hours, events, menu, announcement, separator…).",
    inputSchema: { type: "object", properties: { type: { type: "string", enum: BLOCK_TYPES }, ...blockFields }, required: ["type"] },
  },
  {
    name: "update_block",
    description: "Change a block: title, URL, visibility, schedule and/or content (`data` is merged into the current content).",
    inputSchema: { type: "object", properties: { ...blockId, ...blockFields }, required: ["block_id"] },
  },
  {
    name: "delete_block",
    description: "Delete a block for good. Ask the user first.",
    inputSchema: { type: "object", properties: blockId, required: ["block_id"] },
  },
  {
    name: "reorder_blocks",
    description: "Set the display order: list every block id of the page, top first.",
    inputSchema: { type: "object", properties: { ids: { type: "array", items: { type: "string" } } }, required: ["ids"] },
  },
  {
    name: "set_opening_hours",
    description: "Replace the weekly opening hours of an opening hours block (7 days, Monday first) and optionally its time zone.",
    inputSchema: {
      type: "object",
      properties: { ...blockId, hours: { type: "array", minItems: 7, maxItems: 7, items: dayHours }, timezone: str("IANA time zone, e.g. Europe/Paris") },
      required: ["block_id", "hours"],
    },
  },
  {
    name: "add_closure",
    description: "Add an exceptional closure (holidays, works, bank holiday) to an opening hours block.",
    inputSchema: {
      type: "object",
      properties: { ...blockId, from: date("First closed day"), to: date("Last closed day (inclusive)"), label: str("Reason shown to visitors, e.g. 'Congés d'été'") },
      required: ["block_id", "from", "to"],
    },
  },
  {
    name: "remove_closure",
    description: "Remove the exceptional closure starting on a given day from an opening hours block.",
    inputSchema: { type: "object", properties: { ...blockId, from: date("First day of the closure") }, required: ["block_id", "from"] },
  },
  {
    name: "add_event",
    description: "Add a date (concert, show, special evening…) to an events block. Past dates hide by themselves.",
    inputSchema: {
      type: "object",
      properties: {
        ...blockId,
        date: date("Day of the event"),
        time: str("HH:MM, optional"),
        title: str("Name of the event"),
        place: str("Venue / city, optional"),
        url: str("Tickets or details link, optional"),
        soldOut: { type: "boolean" },
      },
      required: ["block_id", "date", "title"],
    },
  },
  {
    name: "remove_event",
    description: "Remove the events of a day (optionally only the one with this title) from an events block.",
    inputSchema: { type: "object", properties: { ...blockId, date: date("Day of the event"), title: str("Exact title, optional") }, required: ["block_id", "date"] },
  },
];

/** Rights a tool needs (any of them); tools the key can't use are not listed. */
const TOOL_SCOPES: Record<string, ApiScope[]> = {
  update_profile: ["profile"],
  create_block: ["hours", "events", "menu", "links", "blocks"],
  update_block: ["hours", "events", "menu", "links", "blocks"],
  delete_block: ["hours", "events", "menu", "links", "blocks"],
  reorder_blocks: ["blocks"],
  set_opening_hours: ["hours"],
  add_closure: ["hours"],
  remove_closure: ["hours"],
  add_event: ["events"],
  remove_event: ["events"],
};

function toolsFor(scopes: string[]) {
  return TOOLS.filter((t) => !TOOL_SCOPES[t.name] || TOOL_SCOPES[t.name].some((sc) => hasScope(scopes, sc)));
}

type Args = Record<string, unknown>;

function blockIdOf(args: Args): string {
  if (typeof args.block_id !== "string" || !args.block_id) throw new ApiError(422, "block_id is required");
  return args.block_id;
}

function withoutBlockId(args: Args): Args {
  const { block_id: _omit, ...rest } = args;
  void _omit;
  return rest;
}

async function callTool(actor: ApiActor, name: string, args: Args): Promise<unknown> {
  if (TOOL_SCOPES[name] && !toolsFor(actor.scopes).some((t) => t.name === name)) {
    throw new ApiError(403, "This API key is read-only for this part of the page. Create a key with this right in the settings.");
  }
  switch (name) {
    case "get_page": {
      const [profile, blocks] = await Promise.all([getProfile(actor), listBlocks(actor)]);
      return { profile, blocks };
    }
    case "update_profile": return updateProfile(actor, args);
    case "list_blocks": return { blocks: await listBlocks(actor, typeof args.type === "string" ? args.type : null) };
    case "get_block": return getBlock(actor, blockIdOf(args));
    case "create_block": return createBlock(actor, args);
    case "update_block": return updateBlock(actor, blockIdOf(args), withoutBlockId(args));
    case "delete_block": await deleteBlock(actor, blockIdOf(args)); return { deleted: true };
    case "reorder_blocks": return { blocks: await reorderBlocks(actor, args) };
    case "set_opening_hours": {
      const data: Args = { hours: args.hours };
      if (args.timezone !== undefined) data.timezone = args.timezone;
      return updateBlock(actor, blockIdOf(args), { data });
    }
    case "add_closure": return addClosure(actor, blockIdOf(args), withoutBlockId(args));
    case "remove_closure": return removeClosures(actor, blockIdOf(args), String(args.from ?? ""));
    case "add_event": return addEvent(actor, blockIdOf(args), withoutBlockId(args));
    case "remove_event":
      return removeEvents(actor, blockIdOf(args), { date: String(args.date ?? ""), title: typeof args.title === "string" ? args.title : undefined });
    default: throw new RpcError(-32602, `Unknown tool: ${name}`);
  }
}

class RpcError extends Error {
  constructor(public code: number, message: string) {
    super(message);
  }
}

interface RpcMessage {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

async function handle(actor: ApiActor, msg: RpcMessage): Promise<object | null> {
  const isNotification = msg.id === undefined || msg.id === null;
  try {
    if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") throw new RpcError(-32600, "Invalid request");
    let result: unknown;
    switch (msg.method) {
      case "initialize": {
        const asked = msg.params?.protocolVersion;
        result = {
          protocolVersion: typeof asked === "string" && PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        };
        break;
      }
      case "ping":
        result = {};
        break;
      case "tools/list":
        result = { tools: toolsFor(actor.scopes) };
        break;
      case "tools/call": {
        const name = msg.params?.name;
        if (typeof name !== "string") throw new RpcError(-32602, "Missing tool name");
        const args = (msg.params?.arguments && typeof msg.params.arguments === "object" ? msg.params.arguments : {}) as Args;
        try {
          const out = await callTool(actor, name, args);
          result = { content: [{ type: "text", text: JSON.stringify(out, null, 2) }], structuredContent: out };
        } catch (err) {
          if (!(err instanceof ApiError)) throw err;
          result = { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
        }
        break;
      }
      default:
        if (msg.method.startsWith("notifications/")) return null;
        throw new RpcError(-32601, `Method not found: ${msg.method}`);
    }
    return isNotification ? null : { jsonrpc: "2.0", id: msg.id, result };
  } catch (err) {
    if (isNotification) return null;
    const code = err instanceof RpcError ? err.code : -32603;
    const message = err instanceof RpcError ? err.message : "Internal error";
    if (!(err instanceof RpcError)) console.error("[mcp]", err);
    return { jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } };
  }
}

export async function POST(req: Request) {
  const actor = await authenticateApiRequest(req);
  if (actor instanceof NextResponse) return actor;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 });
  }

  const batch = Array.isArray(body);
  const messages = (batch ? body : [body]) as RpcMessage[];
  if (messages.length === 0 || messages.length > 20) {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } }, { status: 400 });
  }
  const replies = (await Promise.all(messages.map((m) => handle(actor, m)))).filter((r) => r !== null);
  // Only notifications: nothing to answer.
  if (replies.length === 0) return new NextResponse(null, { status: 202 });
  return NextResponse.json(batch ? replies : replies[0], { headers: { "Cache-Control": "no-store" } });
}

/** No server-initiated stream: this server is stateless. */
export async function GET() {
  return apiError(405, "Use POST (MCP Streamable HTTP, stateless)");
}

export async function DELETE() {
  return apiError(405, "This MCP server has no sessions");
}
