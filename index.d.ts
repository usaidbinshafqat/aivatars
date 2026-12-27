export type Vec3 = [number, number, number];
export interface Spec { name: string; about?: string; surface?: string | Record<string, unknown>; body: object[]; head?: { at: Vec3; parts: object[]; surface?: unknown }; arms?: object; legs?: object; face?: object; paint?: object[]; scatter?: object[]; joints?: Record<string, object>; props?: Record<string, object>; states?: Record<string, object>; hold?: string | Item; fit?: object; frame?: object; [key: string]: unknown }
export interface Problem { path: string; message: string }
export interface Validation { ok: boolean; errors: Problem[] }
export type GazeMode = 'cursor' | 'typing';
export interface GazeTarget { x: number; y: number; mode?: GazeMode; head?: number }
export interface GazeOptions { mode?: GazeMode; head?: number }
export interface TypingGazeOptions { y?: number; span?: number; head?: number }
export type GazeInput = [number, number] | GazeTarget | { progress: number; y?: number; span?: number; head?: number } | string | null;
export class AvatarElement extends HTMLElement {
  spec: Spec; state: string;
  /** Seconds a change of pose takes. 0.8 by default, 0 jumps straight there. */
  transition: number;
  /** An item name such as "chai", or an item object. null goes back to the character's own, "none" empties the hands. */
  get hold(): string | Item | null; set hold(item: string | Item | null); readonly states: { id: string; label: string }[];
  /** Live eye/head tracking target in [-1, 1], or null to return to the state's own gaze. */
  get gaze(): Required<GazeTarget> | null; set gaze(target: GazeInput | undefined);
  look(x: number, y: number, options?: GazeOptions): void;
  look(target?: GazeInput, options?: GazeOptions): void;
  lookTyping(progress: number | null, options?: TypingGazeOptions): void;
  load(spec: Spec): Validation; turn(radians: number): void;
  snapshot(options?: { size?: number; state?: string; background?: string }): Promise<Blob>;
  sheet(options?: { cell?: number; columns?: number; background?: string }): Promise<{ blob: Blob; map: Record<string, { x: number; y: number; w: number; h: number }> }>;
}
export interface Item { id?: string; label: string; words?: string[]; hands?: 1 | 2; pose?: string; grip?: number; on?: string; at?: Vec3; rot?: Vec3; scale?: number; surface?: string | Record<string, unknown>; parts: object[] }
export const ITEMS: Record<string, Item>;
export function findItem(text: string): Item | undefined;
export function buildItemPrompt(idea: string): string;
export function readItem(answer: string | object): Validation & { item?: Item };
export function validateItem(item: unknown): Validation;
export function gazeFromPoint(point: { clientX: number; clientY: number } | { x: number; y: number } | [number, number], origin: { left: number; top: number; width: number; height: number } | { x: number; y: number } | [number, number], range?: number | [number, number]): Required<GazeTarget>;
export function gazeFromTyping(progress: number | null, options?: TypingGazeOptions): Required<GazeTarget> | null;
export function normalizeGaze(target: GazeInput | number | undefined, yOrOptions?: number | GazeOptions, options?: GazeOptions): Required<GazeTarget> | null;
export function parseGaze(text: string): Required<GazeTarget> | null;
export function define(tag?: string): void;
export function validate(spec: unknown): Validation;
export function fromSeed(n: number | string): Spec;
export function buildPrompt(idea: string): string;
export interface PackPlan { name: string; about?: string; palette: string[]; surfaces: string[]; eyes: string; look: string; props?: Record<string, object>; states?: Record<string, object>; cast: { name: string; idea: string }[] }
export interface Pack { id: string; name: string; about?: string; theme?: string; style: { palette: string[]; surfaces: string[]; eyes: string; look: string }; characters: Spec[]; failed?: { name: string; message: string }[] }
export type PackProgress = { step: 'plan'; plan: PackPlan; done: number; total: number } | { step: 'character'; name: string; ok: boolean; done: number; total: number };
export function createPack(theme: string, options: { ask: (prompt: string) => Promise<string | object> | string | object; count?: number; tries?: number; parallel?: number; onProgress?: (e: PackProgress) => void }): Promise<Pack>;
export function buildCrewPrompt(theme: string, options?: { count?: number }): string;
export function readCrew(answer: string | object, theme?: string): Validation & { pack?: Pack };
export function buildPackPrompt(theme: string, options?: { count?: number }): string;
export function packCharacterPrompt(plan: PackPlan, index: number): string;
export function assemblePack(plan: PackPlan, specs: Spec[], theme?: string): Pack;
export function validatePlan(plan: unknown, count?: number): Validation;
export function validateMember(plan: PackPlan, spec: unknown): Validation;
export function validatePack(pack: unknown): Validation;
export function readJSON(answer: string | object): object;
export const PROMPT: string; export const MOLD: Spec; export const MAX_SEED: number; export const COMBINATIONS: number;
declare global { interface HTMLElementTagNameMap { 'ai-avatar': AvatarElement } }
