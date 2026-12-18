// Challenge a Friend: publish your club and play one-off friendlies against other
// managers' published clubs. Everything lives on the backend; without a server or
// an account the feature simply says so and the rest of the game keeps working.
import type { ChallengeResult, FriendChallenge } from '../game/types';
import { request } from './server';

interface Envelope<T> {
  data: T;
}

/** Every published challenge, newest first. `mine` marks the signed-in manager's own. */
export async function listChallenges(): Promise<FriendChallenge[]> {
  const body = await request<Envelope<FriendChallenge[]>>('/challenges');
  return body.data;
}

/** Publish (or replace — one challenge per manager) the given club snapshot. */
export async function publishChallenge(snap: Omit<FriendChallenge, 'code' | 'mine'>): Promise<FriendChallenge> {
  const body = await request<Envelope<FriendChallenge>>('/challenges', { method: 'POST', body: snap });
  return body.data;
}

/** Report a finished friendly against this club, so its owner can read the result. */
export async function reportChallengeResult(code: string, result: ChallengeResult): Promise<void> {
  await request<unknown>(`/challenges/${code}/results`, { method: 'POST', body: result });
}

/** Take your own challenge down. */
export async function unpublishChallenge(code: string): Promise<void> {
  await request<unknown>(`/challenges/${code}`, { method: 'DELETE' });
}
