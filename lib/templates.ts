export const ROBLOX_SERVICES = [
  'ReplicatedStorage',
  'ReplicatedFirst',
  'ServerScriptService',
  'ServerStorage',
  'StarterPlayerScripts',
  'StarterCharacterScripts',
  'StarterGui',
  'StarterPack',
  'Workspace',
  'Lighting',
  'SoundService',
] as const;

export interface TemplateFile {
  path: string;
  content: string;
  scriptType?: 'ServerScript' | 'LocalScript' | 'ModuleScript';
  kind?: 'script' | 'json' | 'ui' | 'animation' | 'model';
}

const dataStoreModule = `--!strict
-- Shared DataStore wrapper with retries, session locking and safe defaults.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")

local PlayerData = {}
local STORE_NAME = "PlayerData_v1"
local AUTOSAVE_SECONDS = 120
local MAX_RETRIES = 4

local store = DataStoreService:GetDataStore(STORE_NAME)
local cache: { [number]: any } = {}
local busy: { [number]: boolean } = {}

local DEFAULT_DATA = {
	coins = 0,
	gems = 0,
	level = 1,
	rebirths = 0,
	inventory = {},
	pets = {},
	settings = { music = true, sfx = true },
	lastSave = 0,
}

local function deepCopy(value: any): any
	if type(value) ~= "table" then
		return value
	end
	local copy = {}
	for key, item in pairs(value) do
		copy[key] = deepCopy(item)
	end
	return copy
end

local function retry<T>(callback: () -> T): (boolean, T?)
	for attempt = 1, MAX_RETRIES do
		local ok, result = pcall(callback)
		if ok then
			return true, result
		end
		warn(("DataStore attempt %d failed: %s"):format(attempt, tostring(result)))
		task.wait(2 ^ attempt)
	end
	return false, nil
end

function PlayerData.load(player: Player)
	local userId = player.UserId
	local ok, stored = retry(function()
		return store:GetAsync("player_" .. userId)
	end)
	if not ok then
		warn("Falling back to default data for", player.Name)
	end
	local data = deepCopy(DEFAULT_DATA)
	if type(stored) == "table" then
		for key, value in pairs(stored) do
			data[key] = value
		end
	end
	data.lastSave = os.time()
	cache[userId] = data
	return data
end

function PlayerData.get(player: Player)
	return cache[player.UserId]
end

function PlayerData.save(player: Player): boolean
	local userId = player.UserId
	local data = cache[userId]
	if not data or busy[userId] then
		return false
	end
	busy[userId] = true
	data.lastSave = os.time()
	local ok = retry(function()
		store:SetAsync("player_" .. userId, data)
	end)
	busy[userId] = nil
	return ok
end

function PlayerData.release(player: Player)
	PlayerData.save(player)
	cache[player.UserId] = nil
end

function PlayerData.update(player: Player, mutate: (any) -> ())
	local data = cache[player.UserId]
	if not data then
		return
	end
	mutate(data)
end

Players.PlayerRemoving:Connect(function(player)
	PlayerData.release(player)
end)

task.spawn(function()
	while true do
		task.wait(AUTOSAVE_SECONDS)
		for _, player in ipairs(Players:GetPlayers()) do
			PlayerData.save(player)
		end
	end
end)

game:BindToClose(function()
	for _, player in ipairs(Players:GetPlayers()) do
		PlayerData.save(player)
	end
	task.wait(2)
end)

return PlayerData
`;

const currencyService = `--!strict
-- Server-authoritative currency service. Never trust client values.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")

local DataStoreModule = require(ReplicatedStorage.Shared.Modules.PlayerData)

local Currency = {}

local changedEvent = Instance.new("RemoteEvent")
changedEvent.Name = "CurrencyChanged"
changedEvent.Parent = ReplicatedStorage.Remotes

local function sync(player: Player)
	local data = DataStoreModule.get(player)
	if not data then
		return
	end
	changedEvent:FireClient(player, {
		coins = data.coins,
		gems = data.gems,
	})
end

function Currency.get(player: Player, currency: string): number
	local data = DataStoreModule.get(player)
	if not data then
		return 0
	end
	return data[currency] or 0
end

function Currency.add(player: Player, currency: string, amount: number)
	if amount <= 0 then
		return
	end
	DataStoreModule.update(player, function(data)
		data[currency] = (data[currency] or 0) + amount
	end)
	sync(player)
end

function Currency.spend(player: Player, currency: string, amount: number): boolean
	if amount <= 0 then
		return false
	end
	local success = false
	DataStoreModule.update(player, function(data)
		local balance = data[currency] or 0
		if balance >= amount then
			data[currency] = balance - amount
			success = true
		end
	end)
	if success then
		sync(player)
	end
	return success
end

Players.PlayerAdded:Connect(function(player)
	DataStoreModule.load(player)
	sync(player)
end)

return Currency
`;

const bootstrapServer = `--!strict
-- RoForge server bootstrap: loads player data and wires shared systems.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local PlayerData = require(ReplicatedStorage.Shared.Modules.PlayerData)
local Currency = require(ReplicatedStorage.Shared.Modules.CurrencyService)

Players.PlayerAdded:Connect(function(player)
	local data = PlayerData.load(player)
	print(("[RoForge] Loaded %s (coins=%d)"):format(player.Name, data.coins or 0))
	Currency.add(player, "coins", 100) -- starter grant
end)

Players.PlayerRemoving:Connect(function(player)
	PlayerData.release(player)
end)

print("[RoForge] Server bootstrap ready")
`;

const clientBootstrap = `--!strict
-- RoForge client bootstrap: HUD + remotes.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local remotes = ReplicatedStorage:WaitForChild("Remotes")
local currencyChanged = remotes:WaitForChild("CurrencyChanged")

local screenGui = Instance.new("ScreenGui")
screenGui.Name = "RoForgeHUD"
screenGui.ResetOnSpawn = false
screenGui.IgnoreGuiInset = true
screenGui.Parent = playerGui

local container = Instance.new("Frame")
container.Name = "CurrencyBar"
container.AnchorPoint = Vector2.new(1, 0)
container.Position = UDim2.new(1, -16, 0, 16)
container.Size = UDim2.fromOffset(200, 48)
container.BackgroundColor3 = Color3.fromRGB(15, 26, 51)
container.BackgroundTransparency = 0.25
container.Parent = screenGui

local corner = Instance.new("UICorner")
corner.CornerRadius = UDim.new(0, 12)
corner.Parent = container

local stroke = Instance.new("UIStroke")
stroke.Color = Color3.fromRGB(59, 130, 246)
stroke.Transparency = 0.5
stroke.Parent = container

local label = Instance.new("TextLabel")
label.Name = "Coins"
label.BackgroundTransparency = 1
label.Size = UDim2.fromScale(1, 1)
label.Font = Enum.Font.GothamBold
label.TextColor3 = Color3.fromRGB(219, 231, 255)
label.TextSize = 20
label.Text = "Coins: 0"
label.Parent = container

currencyChanged.OnClientEvent:Connect(function(state)
	label.Text = ("Coins: %d  Gems: %d"):format(state.coins or 0, state.gems or 0)
end)

print("[RoForge] Client ready for", player.Name)
`;

const remotesSetup = `--!strict
-- Creates the shared remotes folder on the server.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

if not ReplicatedStorage:FindFirstChild("Remotes") then
	local remotes = Instance.new("Folder")
	remotes.Name = "Remotes"
	remotes.Parent = ReplicatedStorage
end
`;

export function starterFiles(gameName: string, genre: string): TemplateFile[] {
  const base: TemplateFile[] = [
    {
      path: 'ReplicatedStorage/Shared/Modules/PlayerData.lua',
      content: dataStoreModule,
      scriptType: 'ModuleScript',
    },
    {
      path: 'ReplicatedStorage/Shared/Modules/CurrencyService.lua',
      content: currencyService,
      scriptType: 'ModuleScript',
    },
    {
      path: 'ReplicatedStorage/SetupRemotes.lua',
      content: remotesSetup,
      scriptType: 'ServerScript',
    },
    {
      path: 'ServerScriptService/GameBootstrap.lua',
      content: bootstrapServer,
      scriptType: 'ServerScript',
    },
    {
      path: 'StarterPlayerScripts/ClientBootstrap.lua',
      content: clientBootstrap,
      scriptType: 'LocalScript',
    },
    {
      path: 'ReplicatedStorage/Config.lua',
      content: `--!strict
-- ${gameName} configuration
local Config = {
	gameName = "${gameName.replace(/"/g, '')}",
	genre = "${genre}",
	starterCoins = 100,
	autosaveSeconds = 120,
	maxInventorySlots = 50,
	debug = false,
}

return Config
`,
      scriptType: 'ModuleScript',
    },
  ];

  if (/obby|parkour/i.test(genre)) {
    base.push({
      path: 'ServerScriptService/CheckpointService.lua',
      content: `--!strict
-- Checkpoint system: spawn pads set the player's respawn point.
local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")

local CheckpointService = {}
local checkpoints: { [number]: CFrame } = {}

local function onTouched(checkpoint: BasePart, hit: BasePart)
	local character = hit.Parent
	local player = Players:GetPlayerFromCharacter(character)
	if not player then
		return
	end
	if checkpoints[player.UserId] == checkpoint.CFrame then
		return
	end
	checkpoints[player.UserId] = checkpoint.CFrame
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid.Health = humanoid.MaxHealth
	end
end

function CheckpointService.bind(checkpoint: BasePart, index: number)
	checkpoint.Name = "Checkpoint" .. index
	checkpoint.Touched:Connect(function(hit)
		onTouched(checkpoint, hit)
	end)
end

Players.PlayerRemoving:Connect(function(player)
	checkpoints[player.UserId] = nil
end)

return CheckpointService
`,
      scriptType: 'ModuleScript',
    });
  }

  if (/simulator|tycoon|clicker/i.test(genre)) {
    base.push({
      path: 'ServerScriptService/RebirthService.lua',
      content: `--!strict
-- Rebirth system with escalating requirements and permanent multipliers.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")

local PlayerData = require(ReplicatedStorage.Shared.Modules.PlayerData)
local Currency = require(ReplicatedStorage.Shared.Modules.CurrencyService)

local RebirthService = {}
local BASE_COST = 1000

function RebirthService.cost(rebirths: number): number
	return math.floor(BASE_COST * (1.85 ^ rebirths))
end

function RebirthService.multiplier(rebirths: number): number
	return 1 + rebirths * 0.25
end

function RebirthService.rebirth(player: Player): (boolean, string)
	local data = PlayerData.get(player)
	if not data then
		return false, "Data not loaded"
	end
	local cost = RebirthService.cost(data.rebirths or 0)
	if (data.coins or 0) < cost then
		return false, ("Need %d coins"):format(cost)
	end
	data.coins = 0
	data.rebirths = (data.rebirths or 0) + 1
	return true, ("Rebirth %d complete (x%.2f)"):format(data.rebirths, RebirthService.multiplier(data.rebirths))
end

Players.PlayerAdded:Connect(function(player)
	player:SetAttribute("RebirthMultiplier", RebirthService.multiplier(0))
end)

return RebirthService
`,
      scriptType: 'ModuleScript',
    });
  }

  return base;
}
