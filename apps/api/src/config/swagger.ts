import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Gọi sau `setGlobalPrefix` để tài liệu có đúng đường dẫn `/api/v1`. */
export function setupSwagger(app: NestFastifyApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Homes API')
    .setDescription('Homes API: listings, saved homes, leads and accounts')
    .setVersion('1.0')
    .addCookieAuth('homes.session_token')
    .build();

  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
}
