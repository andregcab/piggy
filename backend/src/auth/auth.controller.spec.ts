import type { Response } from 'express';
import { Sessions } from './session.guard';
import { PrismaService } from '../prisma/prisma.service';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;

  const mockAuthService = {
    register: jest.fn(),
    login: jest.fn(),
    me: jest.fn(),
    updateMe: jest.fn(),
    changePassword: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: Sessions, useValue: { issue: jest.fn() } },
        { provide: PrismaService, useValue: {} },
        { provide: AuthService, useValue: mockAuthService },
      ],
    })
      // Rate limiting is covered by test/rate-limit.e2e-spec.ts.
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<AuthController>(AuthController);
  });

  describe('register', () => {
    it('calls authService.register with username and password', async () => {
      mockAuthService.register.mockResolvedValue({
        id: '1',
        tokenVersion: 1,
      });
      await controller.register(
        {
          username: 'alice',
          password: 'Pass1234',
          passwordConfirm: 'Pass1234',
          inviteCode: 'test-code',
        },
        {} as Response,
      );
      expect(mockAuthService.register).toHaveBeenCalledWith(
        'alice',
        'Pass1234',
        'test-code',
      );
    });
  });

  describe('login', () => {
    it('calls authService.login with username and password', async () => {
      mockAuthService.login.mockResolvedValue({
        id: '1',
        tokenVersion: 1,
      });
      await controller.login(
        {
          username: 'alice',
          password: 'Pass1234',
        },
        {} as Response,
      );
      expect(mockAuthService.login).toHaveBeenCalledWith('alice', 'Pass1234');
    });
  });
});
