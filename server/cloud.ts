import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { randomBytes } from "node:crypto";
import multer from "multer";
import { z } from "zod";
import {
  type CloudRow,
  memberRole,
  applyCommand,
} from "../src/lib/cloud-domain";
import { newDraft } from "../src/lib/seed";
import { query, parseJson, pool } from "./database";
import { authenticated, sha, type Account } from "./auth";
export { authenticated };
export const cloud = Router();
cloud.use(authenticated);
const safe =
  (f: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    f(req, res).catch(next);
  };
function toRow(row: any): CloudRow {
  return { ...row, payload: parseJson(row.payload) };
}
function publicRow(row: CloudRow, user: Account) {
  const { invite_hash, invite_email, ...rest } = row;
  return {
    ...rest,
    actorRole: memberRole(row, user.id),
    inviteEmail:
      row.created_by === user.id ? (row as any).invite_username : null,
  };
}
async function getRow(id: string, userId: string) {
  if (!z.uuid().safeParse(id).success) throw Error("Invalid promise ID.");
  const { rows } = await query("SELECT * FROM zb_promises WHERE id=$1", [id]);
  if (!rows[0])
    throw Object.assign(Error("Promise not found."), { status: 404 });
  const row = toRow(rows[0]);
  memberRole(row, userId);
  return row;
}
cloud.get(
  "/",
  safe(async (_req, res) => {
    const user: Account = res.locals.user;
    const { rows } = await query(
      "SELECT * FROM zb_promises WHERE worker_id=$1 OR employer_id=$1 ORDER BY updated_at DESC",
      [user.id],
    );
    res.setHeader("Cache-Control", "no-store");
    res.json(rows.map((row) => publicRow(toRow(row), user)));
  }),
);
cloud.post(
  "/",
  safe(async (req, res) => {
    const input = z
      .object({
        role: z.enum(["worker", "employer"]),
        name: z.string().min(1).max(100),
        language: z.enum(["en-IN", "hi-IN", "kn-IN", "ta-IN", "te-IN"]),
      })
      .parse(req.body);
    const user: Account = res.locals.user;
    const d = newDraft();
    d.people[input.role] = { name: input.name, language: input.language };
    d.people[input.role === "worker" ? "employer" : "worker"].name =
      "Your partner";
    d.role = input.role;
    const at = new Date().toISOString();
    const { rows } = await query(
      "INSERT INTO zb_promises (id,created_by,worker_id,employer_id,payload,revision,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
      [
        d.id,
        user.id,
        input.role === "worker" ? user.id : null,
        input.role === "employer" ? user.id : null,
        JSON.stringify({ draft: d, record: null }),
        0,
        at,
        at,
      ],
    );
    res.status(201).json(publicRow(toRow(rows[0]), user));
  }),
);
cloud.post(
  "/join",
  safe(async (req, res) => {
    const { token } = z
      .object({ token: z.string().regex(/^[a-f0-9]{64}$/) })
      .parse(req.body);
    const user: Account = res.locals.user;
    const { rows } = await query(
      "SELECT * FROM zb_promises WHERE invite_hash=$1 AND invite_expires_at>$2",
      [sha(token), new Date().toISOString()],
    );
    if (!rows[0])
      throw Error("Invitation is invalid, expired or already used.");
    const row = toRow(rows[0]) as CloudRow & {
      invite_username: string;
      invite_expires_at: string;
    };
    if (user.id === row.created_by)
      throw Error("Invite the other person. You cannot approve both sides.");
    if (row.invite_username !== user.username)
      throw Error(
        "Sign in with the private username this invitation belongs to.",
      );
    if (!row.invite_role || !["worker", "employer"].includes(row.invite_role))
      throw Error("This invitation is no longer active.");
    const d = row.payload.draft!;
    d.people[row.invite_role] = {
      name: user.display_name,
      language: user.language,
    };
    const { rows: updated } = await query(
      `UPDATE zb_promises SET ${row.invite_role}_id=$1,invite_hash=NULL,invite_username=NULL,invite_role=NULL,payload=$2,revision=revision+1,updated_at=$3 WHERE id=$4 AND revision=$5 RETURNING *`,
      [
        user.id,
        JSON.stringify({ ...row.payload, draft: d }),
        new Date().toISOString(),
        row.id,
        row.revision,
      ],
    );
    if (!updated[0])
      throw Object.assign(
        Error("This promise changed. Ask for a fresh invitation."),
        { status: 409 },
      );
    res.json(publicRow(toRow(updated[0]), user));
  }),
);
cloud.post(
  "/:id/invite",
  safe(async (req, res) => {
    const { username } = z
      .object({
        username: z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z0-9_]{3,40}$/),
      })
      .parse(req.body);
    const user: Account = res.locals.user;
    const row = await getRow(req.params.id as string, user.id);
    if (row.created_by !== user.id || (row.worker_id && row.employer_id))
      throw Error("Only the creator can invite the missing participant.");
    if (username === user.username)
      throw Error("Use the other person’s username.");
    const token = randomBytes(32).toString("hex");
    const { rows } = await query(
      "UPDATE zb_promises SET invite_username=$1,invite_hash=$2,invite_role=$3,invite_expires_at=$4,revision=revision+1,updated_at=$5 WHERE id=$6 AND revision=$7 RETURNING id",
      [
        username,
        sha(token),
        row.worker_id ? "employer" : "worker",
        new Date(Date.now() + 7 * 86400000).toISOString(),
        new Date().toISOString(),
        row.id,
        row.revision,
      ],
    );
    if (!rows[0])
      throw Object.assign(
        Error("The promise changed. Reload before inviting."),
        { status: 409 },
      );
    res.json({ token });
  }),
);
cloud.post(
  "/:id/command",
  safe(async (req, res) => {
    const user: Account = res.locals.user;
    const row = await getRow(req.params.id as string, user.id);
    const { revision, command } = z
      .object({
        revision: z.number().int().nonnegative(),
        command: z.unknown(),
      })
      .parse(req.body);
    if (revision !== row.revision)
      throw Object.assign(
        Error(
          "Your partner updated this promise. Reload the latest version before editing.",
        ),
        { status: 409 },
      );
    const payload = applyCommand(row, command, memberRole(row, user.id));
    const { rows } = await query(
      "UPDATE zb_promises SET payload=$1,revision=revision+1,updated_at=$2 WHERE id=$3 AND revision=$4 RETURNING *",
      [JSON.stringify(payload), new Date().toISOString(), row.id, revision],
    );
    if (!rows[0])
      throw Object.assign(
        Error("A newer edit was saved. Reload before continuing."),
        { status: 409 },
      );
    res.json(publicRow(toRow(rows[0]), user));
  }),
);
cloud.post(
  "/:id/share",
  safe(async (req, res) => {
    const user: Account = res.locals.user;
    const row = await getRow(req.params.id as string, user.id),
      p = row.payload.record,
      v = p?.versions.at(-1);
    if (!p || !v) throw Error("Finish the promise first.");
    const id = randomBytes(16).toString("hex"),
      token = randomBytes(32).toString("hex"),
      ownerToken = randomBytes(32).toString("hex");
    await query(
      "INSERT INTO zb_receipts (id,token_hash,owner_hash,owner_id,promise_id,payload,expires_at,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        id,
        sha(token),
        sha(ownerToken),
        user.id,
        row.id,
        JSON.stringify({ people: p.people, version: v, isDemo: false }),
        new Date(Date.now() + 30 * 86400000).toISOString(),
        new Date().toISOString(),
      ],
    );
    res.json({ id, token, ownerToken });
  }),
);
cloud.get(
  "/:id/export",
  safe(async (req, res) => {
    const row = await getRow(req.params.id as string, res.locals.user.id);
    const clips = await query<{ clip_key: string; mime_type: string; audio: Buffer }>("SELECT clip_key,mime_type,audio FROM zb_audio WHERE promise_id=$1", [row.id]);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      exportedAt: new Date().toISOString(),
      audio: clips.rows.map(clip => ({ key: clip.clip_key, mime: clip.mime_type, base64: Buffer.from(clip.audio).toString("base64") })),
      promise: row.payload.record,
      draft: row.payload.draft,
    });
  }),
);
// Shared records cannot be erased unilaterally by either participant.
const audio = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
});
const audioKey = z
  .string()
  .regex(
    /^[a-f0-9-]+\/(?:name|deal|final|term\/[a-z_]+)\/(?:worker|employer)$/,
  );
cloud.post(
  "/:id/audio",
  audio.single("file"),
  safe(async (req, res) => {
    const user: Account = res.locals.user,
      row = await getRow(req.params.id as string, user.id),
      actor = memberRole(row, user.id);
    const key = audioKey.parse(req.body.key);
    if (!key.endsWith("/" + actor))
      throw Error("You can record only your own voice.");
    if (row.payload.draft?.id !== key.split("/")[0])
      throw Error("Recordings can only be added to the open draft.");
    if (
      !row.payload.draft.consents.worker ||
      !row.payload.draft.consents.employer
    )
      throw Error("Both people must consent before recording.");
    if (row.payload.draft.final[actor])
      throw Error(
        "Your final approval is locked. Reopen your confirmation before replacing audio.",
      );
    if (
      !req.file ||
      !["audio/webm", "audio/ogg", "audio/mp4"].some((t) =>
        req.file!.mimetype.startsWith(t),
      )
    )
      throw Error("Use a supported audio recording.");
    const { rows } = await query<{ total: string | number }>(
      "SELECT COALESCE(SUM(LENGTH(audio)),0) AS total FROM zb_audio WHERE promise_id=$1",
      [row.id],
    );
    if (Number(rows[0]?.total) > 25 * 1024 * 1024)
      throw Error(
        "This promise has reached its recording allowance. Export older recordings before adding more.",
      );
    await query(
      "INSERT INTO zb_audio (promise_id,clip_key,mime_type,audio,created_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (promise_id,clip_key) DO UPDATE SET mime_type=excluded.mime_type,audio=excluded.audio,created_at=excluded.created_at",
      [
        row.id,
        key,
        req.file.mimetype,
        req.file.buffer,
        new Date().toISOString(),
      ],
    );
    res.json({ saved: true });
  }),
);
cloud.get(
  "/:id/audio",
  safe(async (req, res) => {
    const row = await getRow(req.params.id as string, res.locals.user.id);
    const key = audioKey.parse(req.query.key);
    if (
      ![
        row.payload.draft?.id,
        ...(row.payload.record?.versions.map((v) => v.id) ?? []),
      ].includes(key.split("/")[0])
    )
      throw Error("Recording not found.");
    const { rows } = await query<{ mime_type: string; audio: Buffer }>(
      "SELECT mime_type,audio FROM zb_audio WHERE promise_id=$1 AND clip_key=$2",
      [row.id, key],
    );
    if (!rows[0]) {
      res.status(404).json({ error: "No recording exists for this approval." });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.type(rows[0].mime_type).send(rows[0].audio);
  }),
);
