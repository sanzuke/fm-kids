<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Challenge a Friend: one published club snapshot per manager. Another manager
     * plays a one-off friendly against it; the challenger's save is never touched.
     */
    public function up(): void
    {
        Schema::create('challenges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // the share code a friend's client asks for; also the client's guest-club key
            $table->string('code', 16)->unique();
            $table->string('manager', 40);
            $table->string('club', 40);
            $table->unsignedSmallInteger('icon')->default(0);
            $table->string('color', 9);
            $table->string('color2', 9);
            $table->unsignedSmallInteger('season')->default(1);
            $table->string('formation', 10);
            $table->unsignedTinyInteger('mentality')->default(1);
            $table->string('style', 10);
            $table->unsignedSmallInteger('strength')->default(0);
            $table->json('squad');
            $table->timestamps();
            $table->unique('user_id'); // one challenge per manager: publishing replaces it
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('challenges');
    }
};
