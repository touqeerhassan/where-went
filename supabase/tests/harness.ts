/**
 * Runs the real migrations in PGlite (Postgres compiled to WASM) with a small
 * stand-in for Supabase's `auth` schema, so row-level security can be tested
 * offline, per role, in Vitest.
 */
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const MIGRATIONS = join(import.meta.dirname, '..', 'migrations')

const AUTH_STUB = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text not null, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to service_role;
`

export type Db = Awaited<ReturnType<typeof createDb>>

export async function createDb() {
  const pg = new PGlite()
  await pg.exec(AUTH_STUB)
  for (const f of readdirSync(MIGRATIONS).filter((x) => x.endsWith('.sql')).sort()) {
    await pg.exec(readFileSync(join(MIGRATIONS, f), 'utf8'))
  }
  await pg.exec('grant all on all tables in schema public to service_role;')

  let n = 0
  /** Create an account as Supabase Auth would; the signup trigger does the rest. */
  async function signup(name: string): Promise<string> {
    n++
    const id = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
    await pg.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [
      id,
      `${name.toLowerCase()}@example.com`,
      JSON.stringify({ full_name: name }),
    ])
    return id
  }

  /** Run as a signed-in user (null = anon), the way PostgREST does. */
  async function as<T = Record<string, unknown>>(uid: string | null | 'service', sql: string, params: unknown[] = []) {
    const role = uid === 'service' ? 'service_role' : uid ? 'authenticated' : 'anon'
    await pg.exec(`set role ${role}; set request.jwt.claim.sub = '${uid && uid !== 'service' ? uid : ''}';`)
    try {
      return (await pg.query<T>(sql, params)).rows
    } finally {
      await pg.exec(`reset role; reset request.jwt.claim.sub;`)
    }
  }

  /** Superuser query, for setup and assertions. */
  const sql = async <T = Record<string, unknown>>(q: string, params: unknown[] = []) => (await pg.query<T>(q, params)).rows

  return { pg, signup, as, sql }
}
