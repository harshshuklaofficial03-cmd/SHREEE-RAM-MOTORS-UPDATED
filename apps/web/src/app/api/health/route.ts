import { NextResponse } from 'next/server';
import {
  connectToDatabase,
  isDemoModeEnabled,
  isMongoConfigured,
} from '@/lib/db/mongodb';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  const configured = isMongoConfigured();
  const demoMode = isDemoModeEnabled();

  if (!configured) {
    if (demoMode) {
      return NextResponse.json({
        status: 'demo_mode',
        database: 'demo',
        connected: false,
        demoMode: true,
        latencyMs: Date.now() - startedAt,
        message: 'Running in explicit non-production development demo mode.',
        timestamp: new Date().toISOString(),
      });
    }

    return NextResponse.json(
      {
        status: 'not_configured',
        database: 'mongodb',
        connected: false,
        demoMode: false,
        latencyMs: Date.now() - startedAt,
        message: 'Database service is not configured.',
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }

  try {
    const conn = await connectToDatabase();
    const readyState = conn.connection.readyState;
    const isConnected = readyState === 1;

    if (isConnected && conn.connection.db) {
      await conn.connection.db.admin().ping();
    }

    return NextResponse.json(
      {
        status: isConnected ? 'healthy' : 'connecting',
        database: 'mongodb',
        connected: isConnected,
        demoMode: false,
        readyState,
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      { status: isConnected ? 200 : 503 },
    );
  } catch {
    return NextResponse.json(
      {
        status: 'error',
        database: 'mongodb',
        connected: false,
        demoMode: false,
        latencyMs: Date.now() - startedAt,
        error: 'Database service is temporarily unavailable.',
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
