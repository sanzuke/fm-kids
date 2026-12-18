<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Finished challenge friendlies are reported back so the owner can read them. */
    public function up(): void
    {
        Schema::table('challenges', function (Blueprint $table) {
            $table->json('results')->nullable()->after('squad');
        });
    }

    public function down(): void
    {
        Schema::table('challenges', function (Blueprint $table) {
            $table->dropColumn('results');
        });
    }
};
