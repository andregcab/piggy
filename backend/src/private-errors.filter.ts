import { ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Response } from 'express';

// Unexpected ORM and parser errors can include input values. Do not serialize
// those messages, request URLs, headers or bodies into the production log.
@Catch()
export class PrivateErrorsFilter extends BaseExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    if (error instanceof HttpException) return super.catch(error, host);
    Logger.error('Unexpected request failure', 'Piggy');
    const response = host.switchToHttp().getResponse<Response>();
    if (!response.headersSent)
      response
        .status(500)
        .json({ statusCode: 500, message: 'Internal server error' });
    else response.end();
  }
}
