<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = AuditLog::with('user')->orderBy('created_at', 'desc');

        if ($request->filled('action')) {
            $query->where('action', $request->action);
        }

        if ($request->filled('entity_type')) {
            $query->where('entity_type', $request->entity_type);
        }

        if ($request->filled('search')) {
            $s = $request->search;
            $like = \Illuminate\Support\Facades\DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function ($q) use ($s, $like) {
                $q->where('action', $like, "%{$s}%")
                  ->orWhere('entity_type', $like, "%{$s}%")
                  ->orWhere('entity_id', $like, "%{$s}%")
                  ->orWhereHas('user', fn($uq) => $uq->where('name', $like, "%{$s}%")->orWhere('email', $like, "%{$s}%"));
            });
        }

        return response()->json($query->paginate(25));
    }
}
