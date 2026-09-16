import { Body, Controller, Delete, Get, HttpStatus, Inject, Param, ParseUUIDPipe, Patch, Post, Query, ValidationPipe, type Type } from '@nestjs/common';
import { ApiBody, ApiExtraModels, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MESSAGE_CODE } from '../constants/message-code.enum';
import { ResponseType } from '../constants/response-type.enum';
import { ApiResponseDto } from '../decorators/api-response-dto.decorator';
import { RequirePermissions } from '../decorators/require-permissions.decorator';
import { MessageResponseDto } from '../dtos/response/message.response.dto';
import type { MasterEntity } from '../../database/entities/master.entity';
import { createMasterListQueryDto } from './master-list-query.dto';
import { MasterOptionDto } from './master-option.dto';
import { getMasterCrudServiceToken, type MasterCrudService } from './master-crud.service';
import type { MasterListQuery, ResolvedMasterCrudConfig } from './master-crud.types';

// Same options as the global pipe in bootstrap.ts.
const validationOptions = { transform: true, whitelist: true, forbidNonWhitelisted: true, transformOptions: { enableImplicitConversion: false } };

/**
 * Builds a fully wired REST controller for one master resource, at
 * `/master/<path>`.
 *
 * The params are typed `object` / an interface, so their design:paramtypes is
 * `Object` and the global ValidationPipe skips them. Each pipe below is given
 * an explicit `expectedType` instead. Dropping that silently disables every DTO
 * rule on these routes.
 */
export const createMasterCrudController = (config: ResolvedMasterCrudConfig): Type<unknown> => {
    const { label, auth, responseDto, requestDto, updateDto } = config;
    const listQueryPipe = new ValidationPipe({ ...validationOptions, expectedType: createMasterListQueryDto(config) });
    const createPipe = new ValidationPipe({ ...validationOptions, expectedType: requestDto });
    const updatePipe = new ValidationPipe({ ...validationOptions, expectedType: updateDto });
    const listType = config.options.pagination ? ResponseType.PAGINATED : ResponseType.ARRAY;

    @ApiTags(`master: ${config.path}`)
    @ApiExtraModels(requestDto, updateDto)
    @Controller(`master/${config.path}`)
    class MasterCrudController {
        constructor(
            @Inject(getMasterCrudServiceToken(config.entity))
            private readonly service: MasterCrudService<MasterEntity>,
        ) {}

        @Get()
        @RequirePermissions(auth.view)
        @ApiOperation({ summary: `List ${label}` })
        @ApiResponseDto(responseDto, HttpStatus.OK, MESSAGE_CODE.MASTERS_FETCHED, listType, [HttpStatus.BAD_REQUEST])
        findAll(@Query(listQueryPipe) query: MasterListQuery) {
            return this.service.findAll(query);
        }

        // Declared before the :id route so "options" is never read as an id.
        @Get('options')
        @RequirePermissions(auth.view)
        @ApiOperation({ summary: `Active ${label} for pickers` })
        @ApiResponseDto(MasterOptionDto, HttpStatus.OK, MESSAGE_CODE.MASTERS_FETCHED, ResponseType.ARRAY)
        async findOptions() {
            return { data: await this.service.findActiveOptions() };
        }

        @Get(':id')
        @RequirePermissions(auth.view)
        @ApiOperation({ summary: `Get one ${label}` })
        @ApiResponseDto(responseDto, HttpStatus.OK, MESSAGE_CODE.MASTER_FETCHED, undefined, [HttpStatus.NOT_FOUND])
        async findOne(@Param('id', ParseUUIDPipe) id: string) {
            return { data: await this.service.findOne(id) };
        }

        @Post()
        @RequirePermissions(auth.create)
        @ApiOperation({ summary: `Create a ${label}` })
        // Generated methods carry no usable parameter type metadata, so Swagger
        // cannot infer the body from the signature — every body is named here.
        @ApiBody({ type: requestDto })
        @ApiResponseDto(responseDto, HttpStatus.CREATED, MESSAGE_CODE.MASTER_CREATED, undefined, [HttpStatus.BAD_REQUEST, HttpStatus.CONFLICT])
        async create(@Body(createPipe) dto: object) {
            return { data: await this.service.create(dto) };
        }

        @Patch(':id')
        @RequirePermissions(auth.update)
        @ApiOperation({ summary: `Update a ${label}` })
        @ApiBody({ type: updateDto })
        @ApiResponseDto(responseDto, HttpStatus.OK, MESSAGE_CODE.MASTER_UPDATED, undefined, [HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT])
        async update(@Param('id', ParseUUIDPipe) id: string, @Body(updatePipe) dto: object) {
            return { data: await this.service.update(id, dto) };
        }

        @Delete(':id')
        @RequirePermissions(auth.delete)
        @ApiOperation({ summary: `Delete a ${label}` })
        @ApiResponseDto(MessageResponseDto, HttpStatus.OK, MESSAGE_CODE.MASTER_DELETED, undefined, [HttpStatus.NOT_FOUND])
        async remove(@Param('id', ParseUUIDPipe) id: string) {
            await this.service.remove(id);
            return { data: { ok: true } };
        }

        async restore(@Param('id', ParseUUIDPipe) id: string) {
            return { data: await this.service.restore(id) };
        }
    }

    applyRestoreRoute(MasterCrudController.prototype, config);

    // Distinct class names keep Swagger operationIds and Nest error messages
    // readable when several masters are registered.
    Object.defineProperty(MasterCrudController, 'name', { value: `${config.entity.name}Controller` });

    return MasterCrudController;
};

/**
 * The restore endpoint only makes sense for soft-deleting masters. Route
 * decorators are applied after the fact so a hard-deleting one exposes no route
 * at all, rather than one that always fails.
 */
const applyRestoreRoute = (prototype: object, config: ResolvedMasterCrudConfig): void => {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'restore')!;

    if (!config.options.softDelete) {
        delete (prototype as Record<string, unknown>).restore;
        return;
    }

    RequirePermissions(config.auth.update)(prototype, 'restore', descriptor);
    ApiOperation({ summary: `Restore a deleted ${config.label}` })(prototype, 'restore', descriptor);
    ApiResponseDto(config.responseDto, HttpStatus.OK, MESSAGE_CODE.MASTER_RESTORED, undefined, [HttpStatus.NOT_FOUND, HttpStatus.CONFLICT])(
        prototype,
        'restore',
        descriptor,
    );
    Post(':id/restore')(prototype, 'restore', descriptor);
};
