import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CandidaturesService } from './candidatures.service';
import { CreateCandidatureDto } from './dto/create-candidature.dto';
import { UpdateCandidatureDto } from './dto/update-candidature.dto';
import { QueryCandidaturesDto } from './dto/query-candidatures.dto';
import { CandidaturesPaginatedDto } from './dto/candidatures-paginated.dto';
import { Candidature } from './entities/candidature.entity';
import { StatutHistorique } from './entities/statut-historique.entity';

@ApiTags('candidatures')
@Controller('candidatures')
export class CandidaturesController {
  constructor(private readonly candidaturesService: CandidaturesService) {}

  @Post()
  @ApiOperation({ summary: 'Créer une candidature' })
  @ApiCreatedResponse({ type: Candidature })
  @ApiBadRequestResponse({ description: 'Payload invalide' })
  create(@Body() createCandidatureDto: CreateCandidatureDto) {
    return this.candidaturesService.create(createCandidatureDto);
  }

  @Get()
  @ApiOperation({
    summary:
      'Lister les candidatures (pagination, filtrage par statut, recherche)',
  })
  @ApiOkResponse({ type: CandidaturesPaginatedDto })
  findAll(@Query() query: QueryCandidaturesDto) {
    return this.candidaturesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulter le détail d’une candidature' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: Candidature })
  @ApiNotFoundResponse({ description: 'Candidature introuvable' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.candidaturesService.findOne(id);
  }

  @Get(':id/historique')
  @ApiOperation({
    summary: 'Consulter l’historique chronologique des changements de statut',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: StatutHistorique, isArray: true })
  @ApiNotFoundResponse({ description: 'Candidature introuvable' })
  findHistorique(@Param('id', ParseUUIDPipe) id: string) {
    return this.candidaturesService.findHistorique(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Mettre à jour une candidature (y compris son statut, historisé automatiquement)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: Candidature })
  @ApiBadRequestResponse({ description: 'Payload invalide' })
  @ApiNotFoundResponse({ description: 'Candidature introuvable' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCandidatureDto: UpdateCandidatureDto,
  ) {
    return this.candidaturesService.update(id, updateCandidatureDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer une candidature' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Candidature introuvable' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.candidaturesService.remove(id);
  }
}
