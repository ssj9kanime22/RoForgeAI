export interface SeedSkill {
  slug: string;
  name: string;
  category: string;
  description: string;
  content: string;
}

/**
 * Built-in skills. These are injected into the agent system prompt when a task
 * matches their keywords, and are fully editable/disable-able by the user.
 */
export const SEED_SKILLS: SeedSkill[] = [
  {
    slug: 'luau-fundamentals',
    name: 'Roblox Luau fundamentals',
    category: 'Scripting',
    description: 'Language rules, typing, task library and idiomatic Luau for RoForge edits.',
    content: `# Luau fundamentals
- Target Roblox Luau, not vanilla Lua 5.1. Use \`--!strict\` on new modules.
- Use \`task.wait\`, \`task.spawn\`, \`task.defer\` instead of deprecated \`wait\`/\`spawn\`/\`delay\`.
- Prefer \`for i, v in ipairs(t)\` for arrays and \`pairs\` for maps; use generalized iteration \`for k, v in t\` when typing is unambiguous.
- Use type annotations and exported types: \`export type State = { coins: number }\`.
- Use \`::\` casts sparingly and \`assert()\` for narrowing.
- Use \`Instance.new("Part")\` then set properties, then parent last for performance.
- Prefer \`:FindFirstChild(name)\` / \`:WaitForChild(name, timeout)\`; never index with \`game.Workspace.Thing.That.May.Not.Exist\`.
- String formatting: \`("Coins: %d"):format(amount)\`. Avoid concatenating numbers.
- Use \`table.freeze\` for shared constants, \`table.clone\` for shallow copies.
- Signals: \`RBXScriptConnection:Disconnect()\` on cleanup; store connections in a table for teardown.
- Never use \`while true do wait() end\` without \`task.wait\` and a break condition.

## Typical module skeleton
\`\`\`lua
--!strict
local Players = game:GetService("Players")

local Service = {}
Service.__index = Service

export type Config = { enabled: boolean }

function Service.new(config: Config)
	local self = setmetatable({}, Service)
	self.config = config
	return self
end

return Service
\`\`\``,
  },
  {
    slug: 'roblox-debugging',
    name: 'Roblox debugging workflow',
    category: 'Debugging',
    description: 'Find the real cause first, then fix without breaking working systems.',
    content: `# Debugging workflow
1. Reproduce from the actual error text (Output window, stack trace, script:line).
2. Read the failing script fully before editing; follow \`require\` chains to the module that owns the bug.
3. Identify the exact cause: nil index, client/server authority split, wrong parent, missing WaitForChild, race on PlayerAdded, DataStore throttle.
4. State the cause in one sentence before changing code.
5. Fix the cause, not the symptom. Do not wrap everything in pcall to hide errors.
6. Preserve unrelated systems: make the smallest diff that removes the cause.
7. Re-read the patched region and trace the happy path and one failure path.

## Common Roblox causes
- \`Infinite yield possible on 'X:WaitForChild("Y")'\` — object is created later or on the wrong side (client vs server).
- \`attempt to index nil with 'X'\` — data not loaded yet; guard with a loaded flag and \`PlayerAdded\` ordering.
- Client script changes not replicating — client changes to server-owned instances do not replicate.
- RemoteEvent fired before the client script connects — create remotes on the server before players join, use \`WaitForChild\` on the client.
- DataStore errors 502/504 — wrap with retries and backoff, never block the main thread.
- Humanoid movement ignored — server must own teleport/CFrame changes; client \`WalkSpeed\` is replicated from server.

## Reporting
End with: cause, files touched, what changed, how to verify in Studio (F5 test), remaining risks.`,
  },
  {
    slug: 'game-architecture',
    name: 'Roblox game architecture',
    category: 'Architecture',
    description: 'Service layout, module boundaries, remotes and client/server separation.',
    content: `# Architecture rules
- Server is authoritative. Clients send intents over remotes; server validates and mutates state.
- Layout: \`ServerScriptService\` (services + bootstrap), \`ReplicatedStorage/Shared/Modules\` (shared modules), \`ReplicatedStorage/Remotes\` (RemoteEvents/Functions), \`StarterPlayerScripts\` (client controllers), \`StarterGui\` (HUD built by code or UI Studio).
- One bootstrap script per side that requires modules in order; modules return tables with functions, never run top-level loops.
- Name services by domain: CurrencyService, InventoryService, PetService, ShopService, CombatService, DataService, RebirthService.
- DataService owns persistence; other services mutate the in-memory profile only through it.
- Remotes: validate argument types and rate-limit (per player cooldown). Never trust amounts.
- Use CollectionService tags for map interactables so designers can tag objects in Studio.
- Keep the dependency direction: shared modules must not require server modules.

## Folder template
\`\`\`
ReplicatedStorage/Shared/Modules/{DataService,CurrencyService,Config}
ReplicatedStorage/Remotes
ServerScriptService/{GameBootstrap,Systems/...}
StarterPlayerScripts/{ClientBootstrap,Controllers/...}
\`\`\`

## Event flow
Client intent -> RemoteEvent -> server validates -> DataService mutate -> replicate state (attribute or remote) -> client renders.`,
  },
  {
    slug: 'studio-mcp',
    name: 'Roblox Studio MCP operations',
    category: 'Studio MCP',
    description: 'How RoForge drives the local Studio MCP server safely.',
    content: `# Studio MCP workflow
- RoForge never hardcodes MCP tool names. It calls \`tools/list\` on the local bridge and matches capabilities by description keywords.
- Before any mutation, read state: list the Explorer hierarchy, read the target scripts, confirm the parent path exists.
- Create folders/scripts by resolving the discovered creation tool, then set \`Parent\` to the resolved instance path.
- Edit scripts with full-file replacement only after reading the current source; keep unrelated lines untouched.
- Play tests: start test, wait for the result, read Output for errors, then stop. Report actual errors from Output.
- Destructive actions (delete, destroy, remove, publish, upload, save-over) require explicit user approval. RoForge asks before calling them.
- If no bridge is connected, say so plainly and offer to write the scripts into the RoForge project instead; never claim a Studio change happened.
- After an operation, confirm by reading back the created object and report the real result.

## Example intent
"Create a folder called UFOSystem in ReplicatedStorage with the ModuleScripts inside it."
1. tools/list -> find hierarchy read tool + folder create tool + script create tool.
2. Read ReplicatedStorage children to confirm the folder does not already exist.
3. Create folder, then create each ModuleScript with content, parented to the new folder.
4. Read back the folder children and report names.`,
  },
  {
    slug: 'datastore',
    name: 'DataStore and saving',
    category: 'Systems',
    description: 'Safe persistent data with retries, session locking and autosave.',
    content: `# DataStore rules
- Use \`DataStoreService:GetDataStore("PlayerData_v1")\`; version the name when the schema changes.
- Key per user: \`"player_" .. player.UserId\`. Never use names (they change).
- Wrap every call in pcall with exponential backoff (2, 4, 8, 16 s). DataStore throws on throttle.
- Load in \`PlayerAdded\`, save in \`PlayerRemoving\` and in \`game:BindToClose\` with \`task.wait(2)\`.
- Autosave every 120 s per player. Skip if a save is already in flight (busy flag).
- Default missing fields with a deep copy of defaults so old saves keep working.
- Session locking: use \`UpdateAsync\` with a \`sessionJobId\` + timestamp to avoid two servers writing the same profile.
- Never store Instances or functions; only JSON-safe values (numbers, strings, booleans, arrays, maps).
- Do not save on every coin change; mutate memory and flush periodically.

## Ordering guarantee
Load -> cache -> mutate -> periodic flush -> final flush on leave. Guard every consumer with a "data loaded" check.`,
  },
  {
    slug: 'npc-ai',
    name: 'NPC and enemy AI',
    category: 'Systems',
    description: 'Pathfinding NPCs, state machines and server-side combat.',
    content: `# NPC AI
- Use \`PathfindingService:CreatePath({AgentRadius, AgentHeight, AgentCanJump})\`; recompute on target movement or blocked path.
- State machine: Idle -> Chase -> Attack -> Return. Store state on the model attribute for debugging.
- Server owns NPC Humanoids; clients only render effects.
- Throttle path computation per NPC (0.5-1 s) and cap NPC count per zone.
- Use \`Humanoid:MoveTo\` for short moves and \`Path:ComputeAsync\` for navigation around geometry.
- Detect players with a magnitude check inside a bounded loop, not \`Touched\` spam.
- Damage: server validates range and cooldown before applying \`Humanoid:TakeDamage\`.

## Skeleton
\`\`\`lua
local state = "Idle"
local function tick()
	if state == "Chase" then
		local path = pathfinding:CreatePath({ AgentRadius = 2, AgentHeight = 5 })
		local ok = pcall(function() path:ComputeAsync(hrp.Position, target.Position) end)
		if ok and path.Status == Enum.PathStatus.Success then
			for _, waypoint in ipairs(path:GetWaypoints()) do
				humanoid:MoveTo(waypoint.Position)
				humanoid.MoveToFinished:Wait()
			end
		end
	end
end
\`\`\``,
  },
  {
    slug: 'pathfinding',
    name: 'Pathfinding and navigation',
    category: 'Systems',
    description: 'Reliable navigation, waypoint following and stuck recovery.',
    content: `# Pathfinding checklist
- Always check \`path.Status == Enum.PathStatus.Success\` before walking waypoints.
- Use \`path.Blocked:Connect\` to invalidate and recompute.
- Follow waypoints with \`Humanoid:MoveTo\` and \`MoveToFinished:Wait()\`; add a timeout so an unreachable waypoint cannot hang the loop.
- Jump waypoints: if \`waypoint.Action == Enum.PathWaypointAction.Jump\` call \`humanoid.Jump = true\`.
- Stuck recovery: if position barely changed after 2 s, recompute or teleport back to spawn.
- Cost tuning: \`AgentCanJump\`, \`WaypointSpacing\` (2-4 studs is enough), \`Costs\` for water/lava avoidance.
- Never run pathfinding for every NPC every frame; stagger with \`task.wait\` and index-based offsets.`,
  },
  {
    slug: 'pet-systems',
    name: 'Pet systems',
    category: 'Systems',
    description: 'Pet inventory, equipping, following and stat multipliers.',
    content: `# Pet system
- Pet definitions live in a shared module: \`{ id, name, rarity, multiplier, model }\`.
- Player data stores owned pets as \`{ [petId] = count }\` plus \`equipped = {petId, ...}\`.
- Equip limit by player level or gamepass; validate on the server.
- Following: server creates the pet model parented to the character (or a folder) and updates CFrame with a per-pet offset; use \`AlignPosition\` or manual lerp in \`RunService.Heartbeat\` on the server only if it must replicate.
- Better performance: replicate ownership, animate on the client.
- Multipliers: sum equipped pet multipliers, apply in the income calculation, never in the client HUD.
- Hatching: server rolls weighted rarity with a single RNG call, grants the pet through DataService, returns the result over a RemoteFunction.
- Trading (if requested): two-phase confirm with both player ids, lock both inventories during the exchange, re-validate counts before committing.`,
  },
  {
    slug: 'inventory',
    name: 'Inventory systems',
    category: 'Systems',
    description: 'Slot-based inventories with stacking, validation and persistence.',
    content: `# Inventory
- Represent items as \`{ id, name, icon, stackable, maxStack, category }\` in a shared registry.
- Player inventory: \`{ slots = { {itemId, count}, ... }, maxSlots = 50 }\`.
- All mutations go through one server module: \`Inventory.add(player, itemId, count)\`, \`remove\`, \`move\`, \`split\`.
- Validate count is a positive integer and item exists in the registry.
- Replicate with a single RemoteEvent sending the whole inventory (small payloads) or deltas if large.
- Drag and drop UI sends slot indices; server validates both slots and re-sends authoritative state.
- On load, drop unknown item ids (removed content) and clamp counts to maxStack.`,
  },
  {
    slug: 'shops',
    name: 'Shops and currency',
    category: 'Systems',
    description: 'Server-validated purchases, stock, and currency safety.',
    content: `# Shops
- Shop definitions in shared config: \`{ id, items = { {itemId, price, currency, stock} } }\`.
- Purchase flow: client sends \`shopId, itemId\`; server checks shop exists, item exists, stock > 0, price > 0, then \`Currency.spend\` inside the same synchronous block as granting the item.
- Refund if granting fails. Never grant before the spend succeeds.
- Currency values are integers; reject NaN, negatives and huge values.
- Rate-limit purchases per player (e.g. 10/s) and ignore duplicate requests with the same nonce.
- Gamepasses: verify with \`MarketplaceService:UserOwnsGamePassAsync\` on the server, cache for the session.
- Dev products: use \`ProcessReceipt\` with idempotent receipt handling keyed by \`PurchaseId\`.`,
  },
  {
    slug: 'currency-systems',
    name: 'Currency and economy',
    category: 'Systems',
    description: 'Coins, gems, multipliers and anti-duplication rules.',
    content: `# Economy rules
- One module owns balances (\`CurrencyService\`), everyone else calls it.
- Store integers only; format for display on the client.
- Multipliers are computed, never stored: \`income = base * petMultiplier * rebirthMultiplier * gamepassMultiplier\`.
- Rebirth resets the specified currencies only; keep purchased/earned-permanent values.
- Anti-duplication: mutations are synchronous on the server; no yielding between "check balance" and "subtract".
- Log suspicious flows (spend without grant, huge jumps) with \`warn\` including player id.
- Show balance changes over a RemoteEvent, not by polling.`,
  },
  {
    slug: 'admin-systems',
    name: 'Admin command systems',
    category: 'Systems',
    description: 'Safe command handling with permission levels and auditing.',
    content: `# Admin commands
- Permission levels: 0 player, 1 moderator, 2 admin, 3 owner. Store ids in a server-only module (never ReplicatedStorage).
- Chat commands via \`Players.PlayerAdded\` + \`player.Chatted\` are legacy; prefer a TextBox in an admin GUI or \`TextChatService\` commands.
- Parse with a strict grammar: \`/give <player> <currency> <amount>\`; validate every argument and reject unknown commands.
- Every command writes an audit entry (who, what, when) to a server log and optionally a DataStore.
- Dangerous commands (kick, ban, shutdown, wipe) require level 3 plus a confirmation argument.
- Never expose admin remotes to all clients: check permission on the server before acting.`,
  },
  {
    slug: 'ui-development',
    name: 'Roblox UI development',
    category: 'UI',
    description: 'ScreenGui structure, layouts, scaling and polish.',
    content: `# Roblox UI
- Root: ScreenGui with \`ResetOnSpawn = false\`, \`IgnoreGuiInset = true\` for full-screen HUDs.
- Scale with \`UDim2.fromScale\` for responsive panels; use \`UIAspectRatioConstraint\` for icons.
- Layouts: \`UIListLayout\` (lists), \`UIGridLayout\` (grids), \`UIPadding\` for insets, \`UICorner\` (radius 8-12), \`UIStroke\` (1-2 px, transparency 0.5).
- Ordering: set \`LayoutOrder\` or \`ZIndex\` explicitly; do not rely on child order.
- Text: \`Gotham\`/\`GothamBold\` via \`Enum.Font\`, \`TextScaled\` with \`UITextSizeConstraint\` for responsive labels.
- Colors: dark navy panels (#0F1A33) with blue accents (#3B82F6), white text (#DBE7FF), transparency ~0.15-0.3.
- Animate with \`TweenService\` on Position/Size/Transparency, 0.2-0.3 s, \`Enum.EasingStyle.Quad\`.
- Build UI in code when the user wants a script; use RoForge UI Studio for visual layout and export the Luau.
- Always set \`AnchorPoint\` before Position for right/bottom aligned elements.`,
  },
  {
    slug: 'mobile-ui',
    name: 'Mobile and cross-platform UI',
    category: 'UI',
    description: 'Touch targets, safe zones and responsive breakpoints.',
    content: `# Mobile UI
- Minimum touch target 44x44 px equivalent (~0.05 scale on a 1080p screen).
- Use \`GuiService:GetGuiInset()\` and \`screenGui.ScreenInsets\` to avoid notches.
- Detect input: \`UserInputService.TouchEnabled\` vs \`KeyboardEnabled\`; show touch buttons only when needed.
- Prefer scale-based sizes with \`UISizeConstraint\` min/max so tablets do not stretch.
- Test at 390x844 and 1920x1080; RoForge UI Studio previews both.
- Keep critical buttons away from the bottom-right jump/thumbstick zone.
- Use \`UIPadding\` + \`UIListLayout\` rather than absolute offsets for stacked panels.`,
  },
  {
    slug: '3d-modeling',
    name: '3D modeling for Roblox',
    category: 'Creative',
    description: 'Mesh budgets, pivots, materials and Studio import.',
    content: `# Roblox 3D assets
- Roblox mesh limits: 10k triangles per mesh for upload, 20k per model recommended; total place under 100k for mobile.
- Build from primitives in RoForge 3D Studio, then export GLB/OBJ. Roblox Studio imports OBJ/FBX/GLB via \`Asset Manager > Bulk Import\`.
- Keep 1 material per mesh where possible; use texture atlases.
- Set pivot to the base center so props sit on terrain correctly.
- Scale: 1 Roblox stud = 0.28 m. RoForge exports 1 unit = 1 stud for predictable sizing.
- Name meshes by part (\`Rock_Large_A\`) and group under a Model.
- Avoid non-manifold geometry and degenerate triangles; they cause import warnings.
- For procedural props, keep triangle counts low and reuse meshes for repeated assets.`,
  },
  {
    slug: 'animation',
    name: 'Animation workflows',
    category: 'Creative',
    description: 'Rigs, keyframes, easing and KeyframeSequence export.',
    content: `# Animation
- R6 joints: Torso, Head, Left Arm, Right Arm, Left Leg, Right Leg. R15 uses Motor6D names on each limb.
- Roblox animations are \`KeyframeSequence\` -> \`Keyframe\` (Time) -> \`Pose\` (CFrame) with easing style/direction.
- Export from RoForge Animation Studio as \`.rbxmx\` (KeyframeSequence) and import into Studio via \`Animation Editor > Import > From Roblox\` (paste into a KeyframeSequence) or \`AnimationClipProvider\`.
- Keep loops seamless: first and last keyframe identical, duration a multiple of the frame time.
- Easing: Sine/Quad in-out for organic motion, Linear for mechanical, Back for pop.
- 24-30 fps sampling is plenty; 60 fps doubles the file size for no visible gain.
- Server plays animations with \`Humanoid:LoadAnimation\` (or \`Animator:LoadAnimation\`); clients can play cosmetic loops locally.`,
  },
  {
    slug: 'sound-design',
    name: 'Sound design and audio',
    category: 'Creative',
    description: 'Audio budgets, trimming, loops and Roblox upload rules.',
    content: `# Sound
- Roblox audio must be uploaded as ogg/mp3 under 7 minutes; audio uploads cost Robux per upload. RoForge never claims an upload succeeded unless the API returns an asset id.
- Use \`SoundService\` for global music, \`Sound\` instances parented to parts for positional audio, \`SoundGroup\` for buses and volume control.
- Trim silence and normalize peaks to about -3 dBFS before upload; RoForge Sound Studio exports trimmed WAV.
- Loops: set \`Looped = true\` and \`LoopRegion\` or trim to an exact bar length.
- UI sounds should be < 300 ms; footsteps 100-200 ms; music 60-120 s loops.
- Keep simultaneous sounds under ~30; reuse Sound instances instead of creating new ones per hit.`,
  },
  {
    slug: 'thumbnail-design',
    name: 'Roblox thumbnail and icon design',
    category: 'Creative',
    description: 'Dimensions, composition, readability and A/B testing.',
    content: `# Roblox thumbnails
- Dimensions: game icon 512x512 (square, must read at 150 px), thumbnail 1920x1080, gamepass 512x512, badge 512x512, event art 1920x1080.
- Composition: one focal character (35-50% of frame), readable silhouette, high contrast rim light, background blurred/darkened.
- Text: max 4 words, 90-120 px on a 1080p canvas, bold sans, stroke or drop shadow for legibility.
- Roblox overlays play counts on thumbnails: keep the bottom-left 15% clear.
- Reference images must be preserved: keep character identity, clothing, pose and colors; change only background/lighting unless asked.
- Transparent PNG assets: export with alpha, no matte fringe.
- Test 2-3 variants; CTR matters more than detail.`,
  },
  {
    slug: 'optimization',
    name: 'Game optimization',
    category: 'Performance',
    description: 'Reduce lag: instances, loops, replication and rendering.',
    content: `# Optimization
- Profile before optimizing: \`MicroProfiler\` (F9) and the Performance stats.
- Instance count: merge static parts, use unions/meshes sparingly, avoid thousands of individual parts.
- Loops: never per-frame work over all players; use events and throttled loops (0.1-1 s).
- Rendering: \`StreamingEnabled = true\`, set \`ModelStreamingMode\`, reduce transparent parts and high-res textures.
- Physics: anchor static parts, disable \`CanCollide\` on decorations, use \`CollisionFidelity\` boxes for meshes.
- Networking: batch remote calls, send ids not tables when possible, avoid firing remotes every frame.
- Memory: destroy disconnected UI, clear tables on PlayerRemoving, reuse connections.
- Scripts: require modules once, cache service references at the top of the file.`,
  },
  {
    slug: 'security',
    name: 'Security and exploit prevention',
    category: 'Security',
    description: 'Server authority, remote validation, and anti-cheat basics.',
    content: `# Security
- The client is hostile. Every remote handler validates: argument types, ranges, ownership, cooldowns.
- Never send sensitive data to the client (admin ids, drop tables with exact odds if exploitable).
- Rate-limit remotes per player (token bucket, e.g. 20 calls/s) and disconnect on abuse.
- Server owns: currency, inventory, health, damage, teleports, purchases.
- Client-side anti-cheat (WalkSpeed checks) can be bypassed; verify critical movement server-side.
- DataStore: validate loaded data shape; reject or clamp out-of-range values (negative coins, huge counts).
- HTTP requests from the server only; never expose API keys in ReplicatedStorage.
- \`loadstring\` is disabled for clients; never build remote execution surfaces.
- Audit dangerous admin commands and log the actor.
- Test with the exploit mindset: "what can a client send to get free currency?"`,
  },
];
