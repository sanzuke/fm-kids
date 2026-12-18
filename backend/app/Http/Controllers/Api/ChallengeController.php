<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Challenge;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Challenge a Friend: one published club snapshot per manager. Publishing replaces
 * the manager's previous challenge; playing is stateless — the client builds a
 * friendly from the snapshot and the challenger's save is never touched.
 */
class ChallengeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $list = Challenge::query()->orderByDesc('updated_at')->limit(100)->get()
            ->map(fn (Challenge $c) => $this->present($c, $c->user_id === $request->user()->id));

        return response()->json(['data' => $list]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);

        $challenge = Challenge::updateOrCreate(
            ['user_id' => $request->user()->id],
            [...$data, 'code' => Str::random(12), 'results' => null], // a fresh snapshot forgets old reports
        );

        return response()->json(['data' => $this->present($challenge, true)], 201);
    }

    public function show(Challenge $challenge): JsonResponse
    {
        return response()->json(['data' => $this->present($challenge, false)]);
    }

    /** A manager reports a finished friendly played against this club (newest first, max 10). */
    public function results(Request $request, Challenge $challenge): JsonResponse
    {
        $data = $request->validate([
            'manager' => ['required', 'string', 'max:40'],
            'club' => ['required', 'string', 'max:40'],
            'hg' => ['required', 'integer', 'min:0', 'max:99'],
            'ag' => ['required', 'integer', 'min:0', 'max:99'],
            'home' => ['required', 'boolean'],
            'scorers' => ['present', 'array', 'max:20'],
            'scorers.*.name' => ['required', 'string', 'max:40'],
            'scorers.*.min' => ['required', 'integer', 'min:0', 'max:120'],
            'scorers.*.side' => ['required', 'integer', Rule::in(0, 1)],
            'at' => ['required', 'integer', 'min:0'],
        ]);

        $results = $challenge->results ?? [];
        array_unshift($results, $data);
        $challenge->results = array_slice($results, 0, 10);
        $challenge->save();

        return response()->json(['data' => $this->present($challenge, $challenge->user_id === $request->user()->id)]);
    }

    public function destroy(Request $request, Challenge $challenge): JsonResponse
    {
        abort_unless($challenge->user_id === $request->user()->id, 403, 'This challenge is not yours.');

        $challenge->delete();

        return response()->json(null, 204);
    }

    /**
     * The shape the game publishes: a compact club snapshot with 11–20 players.
     *
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'manager' => ['required', 'string', 'max:40'],
            'club' => ['required', 'string', 'max:40'],
            'icon' => ['required', 'integer', 'min:0', 'max:99'],
            'color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{3,8}$/'],
            'color2' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{3,8}$/'],
            'season' => ['required', 'integer', 'min:1', 'max:999'],
            'formation' => ['required', 'string', Rule::in(['4-4-2', '4-3-3', '4-2-3-1', '3-5-2', '3-4-3'])],
            'mentality' => ['required', 'integer', Rule::in(0, 1, 2)],
            'style' => ['required', 'string', Rule::in(['short', 'long', 'counter'])],
            'strength' => ['required', 'integer', 'min:1', 'max:99'],
            'players' => ['required', 'array', 'min:11', 'max:20'],
            'players.*.name' => ['required', 'string', 'max:40'],
            'players.*.pos' => ['required', 'string', Rule::in(['GK', 'CB', 'LB', 'RB', 'CM', 'CAM', 'CDM', 'LW', 'RW', 'ST'])],
            'players.*.ovr' => ['required', 'integer', 'min:1', 'max:99'],
            'players.*.pot' => ['required', 'integer', 'min:1', 'max:99'],
            'players.*.age' => ['required', 'integer', 'min:12', 'max:50'],
            'players.*.speed' => ['required', 'integer', 'min:1', 'max:99'],
            'players.*.shooting' => ['required', 'integer', 'min:1', 'max:99'],
            'players.*.passing' => ['required', 'integer', 'min:1', 'max:99'],
            'players.*.dribbling' => ['required', 'integer', 'min:1', 'max:99'],
            'players.*.defending' => ['required', 'integer', 'min:1', 'max:99'],
            'players.*.stamina' => ['required', 'integer', 'min:1', 'max:99'],
            'players.*.skin' => ['required', 'integer', 'min:0', 'max:9'],
            'players.*.hair' => ['required', 'integer', 'min:0', 'max:9'],
            'players.*.hairStyle' => ['required', 'integer', 'min:0', 'max:9'],
            'players.*.num' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:99'],
        ]);

        return [
            'manager' => $data['manager'],
            'club' => $data['club'],
            'icon' => $data['icon'],
            'color' => $data['color'],
            'color2' => $data['color2'],
            'season' => $data['season'],
            'formation' => $data['formation'],
            'mentality' => $data['mentality'],
            'style' => $data['style'],
            'strength' => $data['strength'],
            'squad' => $data['players'],
        ];
    }

    /** What the game client reads; `players` is the stored squad again. */
    private function present(Challenge $c, bool $mine): array
    {
        return [
            'code' => $c->code,
            'manager' => $c->manager,
            'club' => $c->club,
            'icon' => (int) $c->icon,
            'color' => $c->color,
            'color2' => $c->color2,
            'season' => (int) $c->season,
            'formation' => $c->formation,
            'mentality' => (int) $c->mentality,
            'style' => $c->style,
            'strength' => (int) $c->strength,
            'players' => $c->squad,
            'results' => $c->results ?? [],
            'mine' => $mine,
        ];
    }
}
