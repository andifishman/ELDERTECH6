import { HttpError } from '../../middlewares/errorHandler';
import type { AuthUser } from '../../middlewares/auth';
import * as repo from '../../repositories/administradoresRepository';
import * as auditService from '../audit/AuditService';
import * as accessService from '../access/AccessService';
import { esCuentaProtegida } from '../../config/superAdmins';
import { StatusCodes } from 'http-status-codes';

/**
 * Porteo de `backoffice/src/features/administradores/useAdministradores.ts`.
 *
 * Excepción explícita a "los Services nunca reimplementan autorización":
 * hoy esto lo protege una policy RLS real (`super_admin_perfiles_rls`, chequea
 * `auth.jwt()->>'email'`) porque `rol` en `perfiles_usuario` solo distingue
 * residente/admin/staff — "super_admin" no existe como valor de columna, es
 * puramente un allowlist de emails (ver `config/superAdmins.ts`, también
 * usado por `requireAdmin` en `middlewares/auth.ts`). Como este backend usa
 * service_role (sin RLS), ese chequeo se reimplementa acá a propósito; si no,
 * cualquier admin/staff común podría promover/degradar roles vía la API.
 * Candidato a reemplazar por una columna `rol='super_admin'` real más
 * adelante — fuera de alcance de esta migración.
 */
function requireSuperAdmin(user: AuthUser): void {
  if (!user.isSuperAdmin && !user.isAdminInstitucion) {
    throw new HttpError(StatusCodes.FORBIDDEN, 'Solo una cuenta super admin puede gestionar administradores.');
  }
}

/** Un super admin de institución solo ve y cambia a los de la suya; el Super Super Admin, a cualquiera (null = sin filtro). */
function institucionAcotada(user: AuthUser): string | null {
  if (user.isSuperAdmin || !user.isAdminInstitucion) return null;
  if (!user.organizacionId) throw new HttpError(StatusCodes.FORBIDDEN, 'Este usuario no tiene una institución asociada.');
  return user.organizacionId;
}

export async function listar(user: AuthUser): Promise<repo.PerfilAdmin[]> {
  requireSuperAdmin(user);
  return repo.listarPerfiles(institucionAcotada(user));
}

export async function cambiarRol(user: AuthUser, id: string, rol: repo.RolUsuarioDB): Promise<void> {
  requireSuperAdmin(user);
  if (esCuentaProtegida(id)) {
    throw new HttpError(StatusCodes.FORBIDDEN, 'No se puede modificar el rol de una cuenta super admin.');
  }

  if (!(await repo.actualizarRol(id, rol, institucionAcotada(user)))) throw new HttpError(StatusCodes.NOT_FOUND, 'Usuario no encontrado.');
  // Los permisos por módulo acompañan al acceso: quien entra al backoffice arranca con los de la cuenta plantilla
  // (ver AccessService.USUARIO_PLANTILLA_PERMISOS) y quien sale pierde todo. El Super Admin después ajusta desde Accesos.
  if (rol === 'residente') await accessService.quitarPermisos(id);
  else await accessService.darPermisosIniciales(user, id);
  await auditService.registrarAuditoria(user, {
    accion: 'editar',
    tabla: 'perfiles_usuario',
    registroId: id,
    descripcion: `Cambió el rol de un usuario a "${rol}"`,
  });
}
