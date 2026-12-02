import { TestBed } from '@angular/core/testing';
import { vi, describe, it, expect, beforeEach } from 'vitest';

vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({})),
}));

vi.mock('firebase/app-check', () => ({
  initializeAppCheck: vi.fn(),
  ReCaptchaV3Provider: vi.fn(),
}));

const { setDocMock } = vi.hoisted(() => ({
  setDocMock: vi.fn(async () => {}),
}));

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(() => ({})),
  collection: vi.fn((_db, name: string) => ({ path: name })),
  doc: vi.fn((_db, col: string, id: string) => ({ path: `${col}/${id}` })),
  onSnapshot: vi.fn(() => () => {}),
  setDoc: setDocMock,
  addDoc: vi.fn(),
  deleteDoc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(async () => ({ forEach: () => {} })),
  query: vi.fn(),
  where: vi.fn(),
}));

import { AgendaService } from './agenda.service';

describe('AgendaService - Folgas Específicas', () => {
  let service: AgendaService;

  beforeEach(() => {
    setDocMock.mockClear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(AgendaService);
  });

  it('deve manter dias da semana ativos abertos quando não há folga específica', () => {
    // 2026-12-08 é terça-feira (dayIndex 2, ativo por padrão)
    expect(service.isDiaClosedParaBarbeiro('2026-12-08', 'coser')).toBe(false);
    expect(service.isDiaFolgaEspecifica('2026-12-08', 'coser')).toBe(false);
    expect(service.obterBaseSlotsDoDia('2026-12-08', 'coser').length).toBeGreaterThan(0);
    expect(service.obterHorariosDisponiveis('2026-12-08', 'coser', '1').length).toBeGreaterThan(0);
  });

  it('deve fechar apenas a data específica marcada em diasFolga sem afetar outras semanas do mesmo dia', () => {
    const current = service.configs();
    service.configs.set({
      ...current,
      coser: {
        ...current.coser,
        diasFolga: ['2026-12-08'], // Apenas terça 08/12/2026
      },
    });

    // Terça 08/12/2026 deve estar fechada e sem horários
    expect(service.isDiaFolgaEspecifica('2026-12-08', 'coser')).toBe(true);
    expect(service.isDiaClosedParaBarbeiro('2026-12-08', 'coser')).toBe(true);
    expect(service.obterBaseSlotsDoDia('2026-12-08', 'coser')).toEqual([]);
    expect(service.obterHorariosDisponiveis('2026-12-08', 'coser', '1')).toEqual([]);

    // Terça seguinte (2026-12-15) continua aberta normalmente
    expect(service.isDiaFolgaEspecifica('2026-12-15', 'coser')).toBe(false);
    expect(service.isDiaClosedParaBarbeiro('2026-12-15', 'coser')).toBe(false);
    expect(service.obterBaseSlotsDoDia('2026-12-15', 'coser').length).toBeGreaterThan(0);

    // Outro barbeiro (filippi) não é afetado
    expect(service.isDiaClosedParaBarbeiro('2026-12-08', 'filippi')).toBe(false);
  });

  it('deve retornar indisponível em verificarDisponibilidade quando a data está em diasFolga', async () => {
    const current = service.configs();
    service.configs.set({
      ...current,
      coser: {
        ...current.coser,
        diasFolga: ['2026-12-08'],
      },
    });

    const disponivel = await service.verificarDisponibilidade('2026-12-08', 'coser', '10:00', '1');
    expect(disponivel).toBe(false);
  });

  it('deve deduplicar e ordenar diasFolga ao salvar configuração no Firestore', async () => {
    const coserConfig = {
      ...service.configs().coser,
      diasFolga: ['2026-12-22', '2026-12-08', '2026-12-22'],
    };

    await service.salvarBarbeiroConfig(coserConfig);

    expect(setDocMock).toHaveBeenCalledTimes(1);
    const savedPayload = (setDocMock.mock.calls[0] as any[])[1];
    expect(savedPayload.diasFolga).toEqual(['2026-12-08', '2026-12-22']);
  });
});
