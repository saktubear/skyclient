import React, { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, RotateCcw, Shield, ShieldAlert, User } from 'lucide-react';
import badgeNormalUrl from '../../sky-client/src/main/resources/assets/skyclient/textures/font/sky_badge.png';
import badgeOwnerUrl from '../../sky-client/src/main/resources/assets/skyclient/textures/font/sky_badge_owner.png';
import badgeBetaUrl from '../../sky-client/src/main/resources/assets/skyclient/textures/font/sky_badge_beta.png';
import backdropNight from '../assets/images/minecraft_shader_night_1798101128074.jpg';
import backdropValley from '../assets/images/minecraft_valley_clean_1798101446948.jpg';

type PreviewTab = 'all' | 'ingame' | 'launcher';
type ServerRankStyle = 'vanilla' | 'mvp' | 'team';
type BackdropMode = 'night' | 'valley';
type AccountKind = 'msa' | 'offline';
type RoleId = 'owner' | 'beta' | 'normal';

const OWNERS = ['SkyInSilence'];
const BETA_TESTERS = ['Lynokis'];

interface SamplePlayer {
  id: string;
  username: string;
  uuid: string;
  accountType: AccountKind;
  isSelf?: boolean;
  caption: string;
  skinPrimary: string;
  skinSecondary: string;
  skinHair: string;
}

const SAMPLE_PLAYERS: SamplePlayer[] = [
  {
    id: 'owner-sky',
    username: 'SkyInSilence',
    uuid: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
    accountType: 'msa',
    isSelf: true,
    caption: 'Owner · Microsoft (UUID v4)',
    skinPrimary: '#DC2626',
    skinSecondary: '#18181B',
    skinHair: '#111116',
  },
  {
    id: 'beta-lyn',
    username: 'Lynokis',
    uuid: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
    accountType: 'msa',
    caption: 'Beta Tester · Microsoft (UUID v4)',
    skinPrimary: '#2563EB',
    skinSecondary: '#1E293B',
    skinHair: '#0F172A',
  },
  {
    id: 'normal-steve',
    username: 'Stevex',
    uuid: '6ba7b810-9dad-41d1-80b4-00c04fd430c8',
    accountType: 'msa',
    caption: 'Normal User · Microsoft (UUID v4)',
    skinPrimary: '#0891B2',
    skinSecondary: '#3F3F46',
    skinHair: '#3F2A1D',
  },
  {
    id: 'offline-impostor',
    username: 'SkyInSilence',
    uuid: 'd9e41358-24c2-3b1e-9a41-72b0f4e6a112',
    accountType: 'offline',
    caption: 'Offline Account (UUID v3) · Blocked',
    skinPrimary: '#52525B',
    skinSecondary: '#27272A',
    skinHair: '#18181B',
  },
];

function isPremiumUuid(uuid: string): boolean {
  const clean = uuid.trim().toLowerCase().replace(/-/g, '');
  return /^[0-9a-f]{12}4[0-9a-f]{3}[89ab][0-9a-f]{15}$/.test(clean);
}

function evaluateRole(username: string, uuid: string, accountType: AccountKind): {
  role: RoleId;
  reason: string;
} {
  if (accountType !== 'msa' || !isPremiumUuid(uuid)) {
    return {
      role: 'normal',
      reason: 'Blocked: Offline accounts (UUID v3) always stay normal white and never get Owner or Beta colors.',
    };
  }
  const cleanName = username.trim().toLowerCase();
  const cleanUuid = uuid.trim().toLowerCase();
  const cleanUuidNoDash = cleanUuid.replace(/-/g, '');

  const inList = (entries: string[]) =>
    entries.some((entry) => {
      const e = entry.trim().toLowerCase();
      return e === cleanName || e === cleanUuid || e.replace(/-/g, '') === cleanUuidNoDash;
    });

  if (inList(OWNERS)) {
    return {
      role: 'owner',
      reason: 'Verified Microsoft UUID v4 matched OWNERS list — Red icon in-game and Red OWNER badge in launcher.',
    };
  }
  if (inList(BETA_TESTERS)) {
    return {
      role: 'beta',
      reason: 'Verified Microsoft UUID v4 matched BETA_TESTERS list — Blue icon in-game and Blue BETA badge in launcher.',
    };
  }
  return {
    role: 'normal',
    reason: 'Verified Microsoft UUID v4 not on role lists — standard White Sky Client icon.',
  };
}

function badgeImageForRole(role: RoleId): string {
  if (role === 'owner') return badgeOwnerUrl;
  if (role === 'beta') return badgeBetaUrl;
  return badgeNormalUrl;
}

function MinecraftNametagPlate({
  username,
  role,
  modEnabled,
  rankStyle,
}: {
  username: string;
  role: RoleId;
  modEnabled: boolean;
  rankStyle: ServerRankStyle;
}) {
  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-black/65 border border-black/40 font-mono text-sm tracking-tight select-none whitespace-nowrap">
      {modEnabled && (
        <img
          src={badgeImageForRole(role)}
          alt={`${role} Sky Client crest`}
          referrerPolicy="no-referrer"
          className="w-4 h-4 object-contain shrink-0 [image-rendering:pixelated]"
        />
      )}
      {rankStyle === 'mvp' && (
        <span className="text-[#55FFFF] font-bold">
          [MVP<span className="text-[#FF5555]">+</span>]
        </span>
      )}
      {rankStyle === 'team' && (
        <span className="text-[#FF5555] font-bold">[RED]</span>
      )}
      <span
        className={
          rankStyle === 'mvp'
            ? 'text-[#55FFFF] font-medium'
            : rankStyle === 'team'
              ? 'text-[#FF5555] font-medium'
              : 'text-white font-medium'
        }
      >
        {username}
      </span>
    </div>
  );
}

function VoxelPlayerBust({ player }: { player: SamplePlayer }) {
  return (
    <div className="flex flex-col items-center select-none" aria-hidden="true">
      {/* Head */}
      <div
        className="w-12 h-12 relative border border-black/60"
        style={{ backgroundColor: '#D6A684' }}
      >
        {/* Hair */}
        <div
          className="absolute inset-x-0 top-0 h-3.5"
          style={{ backgroundColor: player.skinHair }}
        />
        {/* Eyes */}
        <div className="absolute top-6 left-2 w-2 h-1.5 bg-white" />
        <div className="absolute top-6 left-3 w-1 h-1.5 bg-[#1E293B]" />
        <div className="absolute top-6 right-2 w-2 h-1.5 bg-white" />
        <div className="absolute top-6 right-3 w-1 h-1.5 bg-[#1E293B]" />
        {/* Mouth */}
        <div className="absolute bottom-2 left-4 right-4 h-1 bg-[#8C5A3C]" />
      </div>
      {/* Torso + Arms */}
      <div className="flex items-start">
        <div
          className="w-4 h-14 border-y border-l border-black/50"
          style={{ backgroundColor: player.skinSecondary }}
        />
        <div
          className="w-12 h-16 border border-black/60 flex items-center justify-center"
          style={{ backgroundColor: player.skinPrimary }}
        >
          <div className="w-4 h-4 bg-white/15" />
        </div>
        <div
          className="w-4 h-14 border-y border-r border-black/50"
          style={{ backgroundColor: player.skinSecondary }}
        />
      </div>
      {/* Legs */}
      <div className="flex">
        <div className="w-6 h-10 bg-[#1F2937] border-l border-b border-r border-black/60" />
        <div className="w-6 h-10 bg-[#111827] border-r border-b border-black/60" />
      </div>
    </div>
  );
}

export default function SkyNametagsPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('all');
  const [modEnabled, setModEnabled] = useState(true);
  const [showSelf, setShowSelf] = useState(true);
  const [rankStyle, setRankStyle] = useState<ServerRankStyle>('vanilla');
  const [backdrop, setBackdrop] = useState<BackdropMode>('night');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('owner-sky');

  const [testUsername, setTestUsername] = useState<string>('SkyInSilence');
  const [testAccountKind, setTestAccountKind] = useState<AccountKind>('msa');

  const activeLauncherAccount = useMemo(
    () => SAMPLE_PLAYERS.find((p) => p.id === selectedAccountId) ?? SAMPLE_PLAYERS[0],
    [selectedAccountId]
  );

  const testUuid = useMemo(() => {
    if (testAccountKind === 'offline') {
      return 'd9e41358-24c2-3b1e-9a41-72b0f4e6a112'; // UUID v3 (offline)
    }
    const clean = testUsername.trim().toLowerCase();
    if (clean === 'lynokis') return '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    if (clean === 'skyinsilence') return 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
    return '6ba7b810-9dad-41d1-80b4-00c04fd430c8'; // UUID v4 (premium)
  }, [testUsername, testAccountKind]);

  const liveResult = useMemo(
    () => evaluateRole(testUsername || 'Player', testUuid, testAccountKind),
    [testUsername, testUuid, testAccountKind]
  );

  const launcherRoleEval = useMemo(
    () =>
      evaluateRole(
        activeLauncherAccount.username,
        activeLauncherAccount.uuid,
        activeLauncherAccount.accountType
      ),
    [activeLauncherAccount]
  );

  const resetPreview = () => {
    setActiveTab('all');
    setModEnabled(true);
    setShowSelf(true);
    setRankStyle('vanilla');
    setBackdrop('night');
    setSelectedAccountId('owner-sky');
    setTestUsername('SkyInSilence');
    setTestAccountKind('msa');
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white flex flex-col">
      {/* Three-zone top navigation bar */}
      <header className="border-b border-white/[0.12] bg-[#09090C]">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Sky Client
          </span>

          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'all'
                  ? 'text-[#FACC15] underline underline-offset-8 decoration-2'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Everything Built
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ingame')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'ingame'
                  ? 'text-[#FACC15] underline underline-offset-8 decoration-2'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              In-Game Nametags
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('launcher')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'launcher'
                  ? 'text-[#FACC15] underline underline-offset-8 decoration-2'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Launcher Badges
            </button>
          </nav>

          <button
            type="button"
            onClick={resetPreview}
            className="px-4 py-2 rounded-lg bg-[#111116] hover:bg-white/[0.1] border border-white/[0.14] text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
        </div>
      </header>

      <main className="max-w-[1200px] w-full mx-auto px-6 py-8 space-y-10 flex-1">
        {/* Intro & Current Role List Summary */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs text-zinc-400">
              Unlisted Preview · NametagsModule + SkyRoleService + Sky Launcher
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Nametags & Role Badges Preview
            </h1>
            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
              Verified Microsoft Owners show a{' '}
              <span className="px-1.5 py-0.5 rounded-[4px] bg-[#FF2900] text-white font-semibold text-xs align-middle">
                Red #FF2900
              </span>{' '}
              crest icon, Beta Testers show a{' '}
              <span className="px-1.5 py-0.5 rounded-[4px] bg-[#001EFF] text-white font-semibold text-xs align-middle">
                Blue #001EFF
              </span>{' '}
              crest icon, and normal or offline accounts always stay{' '}
              <span className="text-white font-semibold">White</span>. Toggle the Nametags mod off to hide the icon.
            </p>
          </div>

          {/* 3 Actual PNG Assets Used in the Mod */}
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="px-4 py-3 rounded-xl bg-[#09090C] border border-white/[0.12] flex items-center gap-3">
              <img
                src={badgeOwnerUrl}
                alt="Owner red badge PNG"
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white">Owner</div>
                <div className="text-[11px] font-mono text-[#FF2900]">SkyInSilence</div>
              </div>
            </div>
            <div className="px-4 py-3 rounded-xl bg-[#09090C] border border-white/[0.12] flex items-center gap-3">
              <img
                src={badgeBetaUrl}
                alt="Beta Tester blue badge PNG"
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white">Beta Tester</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-[2px] bg-[#001EFF] shrink-0" aria-hidden="true" />
                  <span className="text-[11px] font-mono text-zinc-200">Lynokis</span>
                </div>
              </div>
            </div>
            <div className="px-4 py-3 rounded-xl bg-[#09090C] border border-white/[0.12] flex items-center gap-3">
              <img
                src={badgeNormalUrl}
                alt="Normal white badge PNG"
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white">Normal</div>
                <div className="text-[11px] font-mono text-zinc-400">Everyone else</div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: In-Game Minecraft Nametag Scene */}
        {(activeTab === 'all' || activeTab === 'ingame') && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  In-Game Vanilla Nametags
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Actual bitmap font glyphs rendered before the player name — toggle the Nametags mod off to hide them
                </p>
              </div>

              {/* Interactive In-Game Module Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModEnabled((v) => !v)}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    modEnabled
                      ? 'bg-[#FACC15] text-black border-[#FACC15]'
                      : 'bg-[#09090C] text-zinc-300 border-white/[0.14] hover:border-white/[0.3]'
                  }`}
                >
                  {modEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>Nametags Mod: {modEnabled ? 'On' : 'Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSelf((v) => !v)}
                  disabled={!modEnabled}
                  className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    !modEnabled
                      ? 'bg-[#09090C] text-zinc-600 border-white/[0.08] cursor-not-allowed'
                      : showSelf
                        ? 'bg-white text-black border-white cursor-pointer'
                        : 'bg-[#09090C] text-zinc-300 border-white/[0.14] hover:border-white/[0.3] cursor-pointer'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Show Own Nametag: {showSelf ? 'On' : 'Off'}</span>
                </button>

                <div className="flex items-center p-1 rounded-lg bg-[#09090C] border border-white/[0.12]">
                  {(['vanilla', 'mvp', 'team'] as ServerRankStyle[]).map((styleId) => (
                    <button
                      key={styleId}
                      type="button"
                      onClick={() => setRankStyle(styleId)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        rankStyle === styleId
                          ? 'bg-white text-black font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {styleId === 'vanilla' ? 'Clean' : styleId === 'mvp' ? '[MVP+]' : '[RED]'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center p-1 rounded-lg bg-[#09090C] border border-white/[0.12]">
                  {(['night', 'valley'] as BackdropMode[]).map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setBackdrop(bg)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        backdrop === bg
                          ? 'bg-[#111116] text-[#FACC15] border border-white/[0.16]'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {bg === 'night' ? 'Night' : 'Valley'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Viewport */}
            <div className="relative rounded-2xl overflow-hidden border border-white/[0.14] bg-[#09090C] min-h-[380px] flex flex-col justify-end">
              <img
                src={backdrop === 'night' ? backdropNight : backdropValley}
                alt="Minecraft shader world background"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/45" />

              {/* Center crosshair */}
              <div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-65"
                aria-hidden="true"
              >
                <div className="w-4 h-0.5 bg-white" />
                <div className="w-0.5 h-4 bg-white -mt-[9px] mx-auto" />
              </div>

              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 px-6 py-10 items-end">
                {SAMPLE_PLAYERS.map((player) => {
                  const evalResult = evaluateRole(player.username, player.uuid, player.accountType);
                  const shouldHideOwn = Boolean(player.isSelf && (!modEnabled || !showSelf));

                  return (
                    <div key={player.id} className="flex flex-col items-center gap-3">
                      <div className="h-9 flex items-center justify-center">
                        {shouldHideOwn ? (
                          <span className="text-[11px] font-mono text-zinc-300 bg-black/60 px-2.5 py-1 rounded">
                            Own tag hidden in F5
                          </span>
                        ) : (
                          <MinecraftNametagPlate
                            username={player.username}
                            role={evalResult.role}
                            modEnabled={modEnabled}
                            rankStyle={rankStyle}
                          />
                        )}
                      </div>

                      <VoxelPlayerBust player={player} />

                      <div className="text-center space-y-0.5 bg-black/75 border border-white/[0.12] px-3 py-2 rounded-lg w-full">
                        <div className="text-xs font-semibold text-white">
                          {player.username}
                          {player.isSelf ? ' · You (F5)' : ''}
                        </div>
                        <div className="text-[11px] text-zinc-400">{player.caption}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Section 2: Sky Launcher Badges Preview */}
        {(activeTab === 'all' || activeTab === 'launcher') && (
          <section className="space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Sky Launcher Account Badges
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Shown in the top bar pill, Skins & Capes header, and Account Switcher for verified Microsoft accounts only
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Simulated Launcher Surfaces */}
              <div className="lg:col-span-7 rounded-2xl bg-[#09090C] border border-white/[0.12] p-6 space-y-6 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-zinc-400">Launcher Top Bar</div>
                  <div className="p-3 rounded-xl bg-[#000000] border border-white/[0.1] flex items-center justify-between gap-4">
                    <span className="font-display text-sm font-bold text-white">Sky Launcher</span>
                    <div className="h-8.5 pl-2 pr-3 rounded-lg bg-white/[0.06] border border-white/[0.1] flex items-center gap-2">
                      <div
                        className="w-5 h-5 rounded-sm shrink-0"
                        style={{ backgroundColor: activeLauncherAccount.skinPrimary }}
                      />
                      <span className="text-xs font-semibold text-white">
                        {activeLauncherAccount.username}
                      </span>
                      {launcherRoleEval.role === 'owner' && (
                        <span className="px-1.5 py-0.5 rounded-[4px] text-[9px] font-bold tracking-wide leading-none bg-[#FF2900] text-white border border-[#FF2900]">
                          OWNER
                        </span>
                      )}
                      {launcherRoleEval.role === 'beta' && (
                        <span className="px-1.5 py-0.5 rounded-[4px] text-[9px] font-bold tracking-wide leading-none bg-[#001EFF] text-white border border-[#001EFF]">
                          BETA
                        </span>
                      )}
                      <span className="text-[10px] text-zinc-400">
                        · {activeLauncherAccount.accountType === 'msa' ? 'Microsoft' : 'Offline'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-zinc-400">Skins & Capes Header</div>
                  <div className="p-3.5 rounded-xl bg-[#000000] border border-white/[0.1] flex items-center justify-between gap-4">
                    <span className="text-xs text-zinc-400">Active Profile</span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-200 font-medium">
                      <span>{activeLauncherAccount.username}</span>
                      {launcherRoleEval.role === 'owner' && (
                        <span className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold leading-none bg-[#FF2900] text-white">
                          Owner
                        </span>
                      )}
                      {launcherRoleEval.role === 'beta' && (
                        <span className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold leading-none bg-[#001EFF] text-white">
                          Beta Tester
                        </span>
                      )}
                      {launcherRoleEval.role === 'normal' && (
                        <span className="text-[11px] text-zinc-500">· No role badge</span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-zinc-400 pt-2 border-t border-white/[0.08]">
                  {launcherRoleEval.reason}
                </div>
              </div>

              {/* Account Switcher List */}
              <div className="lg:col-span-5 rounded-2xl bg-[#09090C] border border-white/[0.12] p-6 space-y-3">
                <div className="text-xs font-medium text-zinc-400">
                  Account Switcher (click to test)
                </div>
                <div className="space-y-2">
                  {SAMPLE_PLAYERS.map((acc) => {
                    const selected = acc.id === activeLauncherAccount.id;
                    const roleInfo = evaluateRole(acc.username, acc.uuid, acc.accountType);
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setSelectedAccountId(acc.id)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-left cursor-pointer transition-colors ${
                          selected
                            ? 'bg-white/[0.1] border-white/[0.28]'
                            : 'bg-[#000000] border-white/[0.12] hover:border-white/[0.24]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-6 h-6 rounded-sm shrink-0 border border-white/15"
                            style={{ backgroundColor: acc.skinPrimary }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-semibold text-white truncate">
                                {acc.username}
                              </span>
                              {roleInfo.role === 'owner' && (
                                <span className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold leading-none shrink-0 bg-[#FF2900] text-white">
                                  Owner
                                </span>
                              )}
                              {roleInfo.role === 'beta' && (
                                <span className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold leading-none shrink-0 bg-[#001EFF] text-white">
                                  Beta Tester
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              {acc.accountType === 'msa' ? 'Microsoft Account' : 'Offline Account'}
                            </div>
                          </div>
                        </div>

                        {selected && <Check className="w-4 h-4 text-[#FACC15] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section 3: Interactive IGN / Account Checker */}
        <section className="rounded-2xl bg-[#09090C] border border-white/[0.12] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Test Any In-Game Name & Account Type
              </h2>
              <p className="text-xs text-zinc-400">
                Try typing <span className="font-mono text-white">SkyInSilence</span> or{' '}
                <span className="font-mono text-white">Lynokis</span> and switch between Microsoft and Offline
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-5">
              <label htmlFor="ign-tester" className="block text-xs text-zinc-400 mb-1.5">
                Minecraft Username
              </label>
              <input
                id="ign-tester"
                type="text"
                maxLength={16}
                value={testUsername}
                onChange={(e) => setTestUsername(e.target.value)}
                placeholder="Enter IGN (e.g. SkyInSilence)"
                className="w-full h-10 px-3.5 rounded-lg bg-[#000000] border border-white/[0.16] focus:border-[#FACC15] outline-none text-sm font-mono text-white"
              />
            </div>

            <div className="md:col-span-3">
              <span className="block text-xs text-zinc-400 mb-1.5">Account Type</span>
              <div className="grid grid-cols-2 p-1 rounded-lg bg-[#000000] border border-white/[0.14]">
                <button
                  type="button"
                  onClick={() => setTestAccountKind('msa')}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    testAccountKind === 'msa'
                      ? 'bg-[#FACC15] text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Microsoft
                </button>
                <button
                  type="button"
                  onClick={() => setTestAccountKind('offline')}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    testAccountKind === 'offline'
                      ? 'bg-[#EF4444] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Offline
                </button>
              </div>
            </div>

            <div className="md:col-span-4">
              <span className="block text-xs text-zinc-400 mb-1.5">Resulting Nametag</span>
              <div className="h-10 px-3.5 rounded-lg bg-[#111116] border border-white/[0.12] flex items-center justify-between gap-2">
                <MinecraftNametagPlate
                  username={testUsername.trim() || 'Player'}
                  role={liveResult.role}
                  modEnabled={modEnabled}
                  rankStyle={rankStyle}
                />
                {testAccountKind === 'msa' ? (
                  <Shield className="w-4 h-4 text-[#00AF5C] shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-[#FF2900] shrink-0" />
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-zinc-400">{liveResult.reason}</p>
        </section>
      </main>
    </div>
  );
}
