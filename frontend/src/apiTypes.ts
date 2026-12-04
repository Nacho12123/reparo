import type { Incident, IncidentDetail, Location, Metrics, Suggestion, User } from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Contrato común de la API real (FastAPI) y de la API simulada de la demo. */
export interface Api {
  login(email: string, password: string): Promise<{ access_token: string }>
  me(): Promise<User>
  users(role?: string): Promise<User[]>
  locations(): Promise<Location[]>
  classify(title: string, description: string, signal?: AbortSignal): Promise<Suggestion>
  incidents(params: Record<string, string>): Promise<{ items: Incident[]; total: number }>
  incident(id: number): Promise<IncidentDetail>
  createIncident(form: FormData): Promise<Incident>
  updateIncident(id: number, changes: Record<string, unknown>): Promise<IncidentDetail>
  comment(id: number, message: string): Promise<IncidentDetail>
  metrics(): Promise<Metrics>
}
