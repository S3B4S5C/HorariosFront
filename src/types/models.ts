export interface Usuario { id:number; username:string; first_name?:string; last_name?:string; email?:string; is_active?:boolean; rol_nombre:string; rol?:number|null }
export interface TokenLoginResponse { accessToken:string; expiresIn:number; usuario:Usuario }
export interface TokenRefreshResponse { accessToken:string; expiresIn:number }
export interface Login { username:string; password:string }
export interface CambiarPassword { password_actual:string; password_nuevo:string }
export interface Rol { id:number; nombre:string; descripcion?:string; puede_crear_horario?:boolean; puede_editar_horario?:boolean; puede_ver_horario?:boolean; puede_supervisar?:boolean; activo?:boolean }
export interface Docente { id:number; usuario?:number|null; username:string; email:string; first_name:string; last_name:string; nombre_completo:string; carga_min_semanal?:number; carga_max_semanal?:number; activo?:boolean }
export interface Edificio { id:number; nombre:string; codigo:string; direccion?:string }
export interface TipoAmbiente { id:number; nombre:string; descripcion?:string }
export interface Ambiente { id:number; edificio:number; tipo:number; codigo:string; capacidad?:number; piso?:number; edificio_nombre:string; tipo_nombre:string }
export interface TiempoTraslado { id:number; origen:number; destino:number; tiempo_minutos:number; origen_codigo:string; destino_codigo:string }
export interface Calendario { id:number; periodo:number; dias_habiles?:number; hora_inicio:string; duracion_bloque_min?:number }
export interface BloqueHorario { id:number; calendario:number; num_bloque:number; hora_ini:string; hora_fin:string }
export interface DisponibilidadDocente { id:number; docente:number; dia_semana:number; disponible?:boolean }
export interface PreferenciaDisponibilidadBloque { id:number; docente:number; tipo:string; valor:string; peso?:number }
export interface Grupo { id:number; carrera:number; periodo:number; turno:number; nombre:string; codigo:string; capacidad?:number; carrera_sigla:string }
export interface UsuarioList { id:number; username:string; first_name?:string; last_name?:string; email?:string; is_active?:boolean; rol_nombre:string; rol_id?:number|null }[]
/* Algoritmos */
export interface AsignarDocentesRequest { periodo:number }
export interface AsignarAulasRequest { periodo:number }
export interface ConflictosRequest { periodo:number }
export interface ConvertirHorasRequest { horas:number; duracion_bloque_min:number }
