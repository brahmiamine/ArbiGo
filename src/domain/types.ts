import type { StepPreferences } from './step-settings';
import type { DebriefForm, DebriefRecord } from './debrief/schema';
export type Practice = 'FOOT_11' | 'FOOT_8' | 'FUTSAL';
export type MatchStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELED' | 'POSTPONED' | 'OTHER';
export type AnswerValue = 'OK' | 'PROBLEM' | 'NA';
export type EquipmentType = 'SHIRT' | 'SHORTS' | 'SOCKS' | 'SHOES' | 'TOOL' | 'OTHER';
export interface Equipment {
  id: string;
  label: string;
  type: EquipmentType;
  colors: string[];
  photoId?: string;
  active?: boolean;
}
export interface BagItem extends Equipment {
  packed: boolean;
}
export interface Outfit {
  id: string;
  name: string;
  itemIds: string[];
  primaryColor: string;
  secondaryColor?: string;
}
export type KitColors = Record<'home' | 'homeKeeper' | 'away' | 'awayKeeper', string[]>;
export interface Control {
  code: string;
  label: string;
  allowNA?: boolean;
  critical?: boolean;
}
export interface Step {
  code: string;
  title: string;
  offset: number;
  description: string;
  kind: 'checks' | 'arrival' | 'kit' | 'warmup' | 'final' | 'locker' | 'checkin';
  controls: Control[];
}
export interface Template {
  code: string;
  practice: Practice;
  season: string;
  version: number;
  organizer: string;
  status: 'VERIFIED' | 'DRAFT';
  sources: string[];
  steps: Step[];
}
export interface Answer {
  value: AnswerValue;
  at: string;
  comment?: string;
  photoId?: string;
}
export interface StepRun {
  answers: Record<string, Answer>;
  completedAt?: string;
}
export interface Issue {
  id: string;
  stepCode: string;
  controlCode: string;
  critical: boolean;
  reason: string;
  comment?: string;
  photoId?: string;
  status: 'REQUESTED' | 'WAITING' | 'RESOLVED';
  createdAt: string;
  resolvedAt?: string;
}
export interface WarmupPhase {
  status: 'IDLE' | 'RUNNING' | 'PAUSED' | 'FINISHED';
  startedAt?: string;
  pausedAt?: string;
  endedAt?: string;
  pausedMs: number;
}
export interface MatchInput {
  homeTeam: string;
  awayTeam: string;
  homeLogoId?: string;
  awayLogoId?: string;
  designation?: Partial<Pick<DebriefForm, 'matchNumber' | 'referee' | 'assistant1' | 'assistant2'>>;
  practice: Practice;
  kickoffAt: string;
  timezone: string;
  stadium?: string;
  weatherLocation?: import('./weather').WeatherLocation;
  competition?: string;
  category?: string;
}
export type PaymentMethod = 'CHECK' | 'CASH' | 'SPORTCASH';
export interface GeoPosition {
  latitude: number;
  longitude: number;
  accuracy: number;
}
export interface Match extends MatchInput {
  id: string;
  version: number;
  status: MatchStatus;
  template: Template;
  bag: BagItem[];
  outfits: Outfit[];
  colors: KitColors;
  colorsConfirmedAt?: string;
  selectedOutfitId?: string;
  selectedShirtId?: string;
  stepPreferences?: StepPreferences;
  checkout?: { enabled: boolean; completedAt?: string };
  keys?: { enabled: boolean; completedAt?: string };
  lockerRooms?: Partial<Record<'referee' | 'home' | 'away', string>>;
  currentStep: number;
  runs: Record<string, StepRun>;
  issues: Issue[];
  warmup: WarmupPhase[];
  ownerDeviceId?: string;
  fencingVersion: number;
  startedAt?: string;
  closedAt?: string;
  finishedAt?: string;
  debrief?: DebriefRecord;
  closeComment?: string;
  /** Montant propre à ce match ; sans lui, le tarif de sa catégorie s’applique. */
  indemnity?: { amount: number; payment?: PaymentMethod };
  /** Position GPS relevée à la confirmation de l’arrivée au stade. */
  arrivalPosition?: GeoPosition & { at: string };
  originalMatchId?: string;
  notes: { id: string; content: string; at: string }[];
  appliedOperations: string[];
}
export type OperationInput =
  | { type: 'START' }
  | { type: 'ADD_LOCKER_STEPS' }
  | { type: 'ADD_SPORTCASH_STEP' }
  | { type: 'LOCKER_ROOMS'; rooms: { referee: string } | { home: string; away: string } }
  | { type: 'NAVIGATE'; index: number }
  | { type: 'BAG'; itemId: string; packed: boolean }
  | { type: 'SELECT_SHIRT'; itemId: string }
  | {
      type: 'ANSWER';
      stepCode: string;
      controlCode: string;
      value: AnswerValue;
      reason?: string;
      comment?: string;
      photoId?: string;
    }
  | { type: 'COMPLETE'; stepCode: string; position?: GeoPosition }
  | { type: 'BRIEFING'; stepCode: 'captains' | 'assistants' }
  | { type: 'ISSUE_UPDATE'; issueId: string; status: Issue['status']; comment?: string }
  | { type: 'COLORS'; colors: KitColors; selectedOutfitId?: string }
  | { type: 'WARMUP'; phase: number; command: 'START' | 'PAUSE' | 'RESUME' | 'FINISH' }
  | { type: 'KICKOFF'; acknowledged: boolean }
  | { type: 'SPORTCASH_CHECKOUT' }
  | { type: 'KEYS_RETURNED' }
  | { type: 'CLOSE'; reason: 'CANCELED' | 'POSTPONED' | 'OTHER'; comment: string }
  | { type: 'NOTE'; content: string }
  | { type: 'INDEMNITY'; amount: number | null; payment?: PaymentMethod }
  | { type: 'FINISH_MATCH' }
  | { type: 'DEBRIEF'; changes: Partial<DebriefForm> };
export interface Operation {
  id: string;
  matchId: string;
  deviceId: string;
  fencingVersion: number;
  expectedVersion: number;
  occurredAt: string;
  action: OperationInput;
}
export interface Inventory {
  catalogVersion?: number;
  equipment: Equipment[];
  outfits: Outfit[];
}
