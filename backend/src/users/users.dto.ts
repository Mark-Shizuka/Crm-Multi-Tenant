import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator';

/** Todos os campos são obrigatórios: nome, e-mail, senha inicial e papel. */
export class CreateMemberDto {
  @IsString({ message: 'Informe o nome' })
  @MinLength(2, { message: 'Informe o nome (mínimo 2 letras)' })
  @MaxLength(80)
  name: string;

  @IsEmail({}, { message: 'Informe um e-mail válido' })
  email: string;

  /** Senha inicial definida por quem convida (sem serviço de e-mail neste projeto). */
  @IsString({ message: 'Informe a senha inicial' })
  @MinLength(8, { message: 'A senha deve ter no mínimo 8 caracteres' })
  @MaxLength(72)
  password: string;

  @IsIn(['ADMIN', 'MEMBER'], { message: 'Escolha o cargo (Admin ou Membro)' })
  role: 'ADMIN' | 'MEMBER';
}

export class UpdateRoleDto {
  @IsIn(['ADMIN', 'MEMBER'])
  role: 'ADMIN' | 'MEMBER';
}
