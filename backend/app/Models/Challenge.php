<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Challenge a Friend: one published club snapshot per manager. Another manager's
 * client builds a guest club from `squad` and plays a friendly against it.
 */
#[Fillable([
    'user_id', 'code', 'manager', 'club', 'icon', 'color', 'color2', 'season',
    'formation', 'mentality', 'style', 'strength', 'squad',
])]
class Challenge extends Model
{
    protected function casts(): array
    {
        return [
            'squad' => 'array',
            'results' => 'array',
        ];
    }

    /** Routes address a challenge by its share code, not its database id. */
    public function getRouteKeyName(): string
    {
        return 'code';
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
