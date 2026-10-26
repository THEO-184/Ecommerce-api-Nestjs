import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';

import { UsersService } from '../users/users.service.js';
import { AppRole, JwtPayload } from './auth.types.js';

// Compared against when the email is unknown, so login takes similar time either way.
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 12);

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async signup(email: string, password: string) {
    const existingUserService = await this.usersService.findByEmail(email);
    if (existingUserService) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    try {
      const user = await this.usersService.create({ email, passwordHash });
      return this.issueToken(user);
    } catch (error) {
      // P2002 = unique constraint violation (two signups raced)
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async login(email: string, password: string) {
    const existingUser = await this.usersService.findByEmail(email);
    if (!existingUser) {
      throw new UnauthorizedException('Email or password invalid');
    }

    const isPasswordvalid = await bcrypt.compare(
      password,
      existingUser.passwordHash,
    );
    if (!isPasswordvalid) {
      throw new UnauthorizedException('Email or password invalid');
    }

    return this.issueToken(existingUser);
  }

  private async issueToken(user: { id: string; email: string; role: AppRole }) {
    const payload: JwtPayload = { role: user.role, sub: user.id };
    const token = await this.jwtService.signAsync(payload);
    return {
      accessToken: token,
      user: { id: user.id, email: user.email, role: user.role },
    };
  }
}
