/**
 * Canton JSON Ledger API Client
 * Handles communication with Canton Network via JSON Ledger API
 * 
 * Based on Canton Network documentation:
 * https://docs.digitalasset.com/build/3.5/references/json-ledger-api-overview.html
 */

import axios, { AxiosInstance } from 'axios';
import { v4 as uuidv4 } from 'uuid';

const CANTON_JSON_API_URL = process.env.CANTON_JSON_API_URL || 'http://localhost:7575';
const CANTON_API_TOKEN = process.env.CANTON_API_TOKEN || '';
const CANTON_APPLICATION_ID = process.env.CANTON_APPLICATION_ID || 'uttt-app';

interface CantonCommand {
  create?: {
    templateId: string;
    payload: any;
  };
  exercise?: {
    contractId: string;
    choice: string;
    argument: any;
  };
  exerciseByKey?: {
    templateId: string;
    contractKey: any;
    choice: string;
    argument: any;
  };
}

interface SubmitRequest {
  commands: CantonCommand[];
  actAs: string[];
  commandId: string;
  applicationId: string;
  deduplicationPeriod?: {
    duration: string;
  };
}

interface QueryRequest {
  templateIds: string[];
  query?: any;
}

export interface LedgerConfig {
  host: string;
  port: number;
  operatorPartyId: string;
}

export interface CreateMatchContractParams {
  matchId: string;
  playerAPartyId: string;
  playerBPartyId: string;
  stakeCC: string;
  organizerFeePct: string;
}

export interface SettleMatchParams {
  matchContractId: string;
  winnerPartyId: string;
}

export class CantonLedgerClient {
  private client: AxiosInstance;
  private applicationId: string;
  private operatorPartyId: string;
  private connected: boolean = false;

  constructor(config: LedgerConfig) {
    this.applicationId = CANTON_APPLICATION_ID;
    this.operatorPartyId = config.operatorPartyId;
    
    this.client = axios.create({
      baseURL: CANTON_JSON_API_URL,
      headers: {
        'Content-Type': 'application/json',
        ...(CANTON_API_TOKEN && { 'Authorization': `Bearer ${CANTON_API_TOKEN}` })
      },
      timeout: 30000
    });
  }

  /**
   * Connect to Canton Participant Node
   */
  async connect(): Promise<void> {
    try {
      const isHealthy = await this.healthCheck();
      if (isHealthy) {
        this.connected = true;
        console.log('[Canton] Connected to JSON Ledger API');
      } else {
        throw new Error('Canton health check failed');
      }
    } catch (error) {
      console.error('[Canton] Connection failed:', error);
      throw error;
    }
  }

  /**
   * Disconnect from Canton Participant Node
   */
  async disconnect(): Promise<void> {
    this.connected = false;
    console.log('[Canton] Disconnected');
  }

  /**
   * Create a new contract on the Canton ledger
   * @param template Template ID in format "ModuleName:TemplateName"
   * @param payload Contract payload matching the template structure
   * @param actAs Party ID(s) acting as submitter
   * @returns Contract ID of the created contract
   */
  private async createContract(template: string, payload: any, actAs: string | string[]): Promise<string> {
    this.ensureConnected();
    
    const actAsArray = Array.isArray(actAs) ? actAs : [actAs];
    const commandId = `create-${uuidv4()}`;

    const request: SubmitRequest = {
      commands: [{
        create: {
          templateId: template,
          payload: payload
        }
      }],
      actAs: actAsArray,
      commandId: commandId,
      applicationId: this.applicationId,
      deduplicationPeriod: {
        duration: '60s'
      }
    };

    try {
      const response = await this.client.post('/v2/commands/submit-and-wait', request);
      
      // Extract contract ID from response
      const createdEvent = response.data?.transaction?.events?.find((e: any) => e.created);
      if (!createdEvent?.created?.contractId) {
        throw new Error('No contract ID in response');
      }

      return createdEvent.created.contractId;
    } catch (error: any) {
      console.error('Canton create contract error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Exercise a choice on an existing contract
   * @param contractId Contract ID to exercise choice on
   * @param choice Choice name
   * @param argument Choice argument
   * @param actAs Party ID(s) acting as submitter
   * @returns Exercise result
   */
  private async exerciseChoice(
    contractId: string,
    choice: string,
    argument: any,
    actAs: string | string[]
  ): Promise<any> {
    this.ensureConnected();
    
    const actAsArray = Array.isArray(actAs) ? actAs : [actAs];
    const commandId = `exercise-${uuidv4()}`;

    const request: SubmitRequest = {
      commands: [{
        exercise: {
          contractId: contractId,
          choice: choice,
          argument: argument
        }
      }],
      actAs: actAsArray,
      commandId: commandId,
      applicationId: this.applicationId,
      deduplicationPeriod: {
        duration: '60s'
      }
    };

    try {
      const response = await this.client.post('/v2/commands/submit-and-wait', request);
      return response.data;
    } catch (error: any) {
      console.error('Canton exercise choice error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Exercise a choice by contract key instead of contract ID
   * @param template Template ID
   * @param contractKey Contract key value
   * @param choice Choice name
   * @param argument Choice argument
   * @param actAs Party ID(s) acting as submitter
   * @returns Exercise result
   */
  private async exerciseByKey(
    template: string,
    contractKey: any,
    choice: string,
    argument: any,
    actAs: string | string[]
  ): Promise<any> {
    this.ensureConnected();
    
    const actAsArray = Array.isArray(actAs) ? actAs : [actAs];
    const commandId = `exercise-by-key-${uuidv4()}`;

    const request: SubmitRequest = {
      commands: [{
        exerciseByKey: {
          templateId: template,
          contractKey: contractKey,
          choice: choice,
          argument: argument
        }
      }],
      actAs: actAsArray,
      commandId: commandId,
      applicationId: this.applicationId,
      deduplicationPeriod: {
        duration: '60s'
      }
    };

    try {
      const response = await this.client.post('/v2/commands/submit-and-wait', request);
      return response.data;
    } catch (error: any) {
      console.error('Canton exercise by key error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Query active contracts by template
   * @param template Template ID to query
   * @param query Optional query filter
   * @returns Array of active contracts
   */
  private async queryContracts(template: string, query: any = {}): Promise<any[]> {
    this.ensureConnected();
    
    const request: QueryRequest = {
      templateIds: [template],
      query: query
    };

    try {
      const response = await this.client.post('/v2/query', request);
      return response.data?.contracts || [];
    } catch (error: any) {
      console.error('Canton query error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Allocate a new party on the Canton ledger
   * @param identifierHint Hint for party identifier (e.g., user ID)
   * @param displayName Human-readable display name
   * @returns Allocated party identifier
   */
  async allocateParty(identifierHint: string, displayName: string): Promise<string> {
    this.ensureConnected();
    
    try {
      const response = await this.client.post('/v2/parties/allocate', {
        identifierHint: identifierHint,
        displayName: displayName
      });

      return response.data.identifier;
    } catch (error: any) {
      console.error('Canton allocate party error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Create UserIdentity contract on ledger
   */
  async createUserIdentity(userId: string, partyId: string, publicKey: string): Promise<string> {
    return await this.createContract(
      'UserIdentity:UserIdentity',
      {
        owner: partyId,
        userId: userId,
        publicKey: publicKey
      },
      partyId
    );
  }

  /**
   * Create Vault contract on ledger
   */
  async createVault(partyId: string): Promise<string> {
    return await this.createContract(
      'Vault:Vault',
      {
        owner: partyId,
        availableBalance: '0.0',
        lockedBalance: '0.0'
      },
      partyId
    );
  }

  /**
   * Lock stake in Vault
   */
  async lockStake(vaultContractId: string, amount: string, partyId: string): Promise<string> {
    const result = await this.exerciseChoice(
      vaultContractId,
      'LockStake',
      { amount: amount },
      partyId
    );
    
    // Extract new contract ID from result
    const createdEvent = result?.transaction?.events?.find((e: any) => e.created);
    return createdEvent?.created?.contractId || vaultContractId;
  }

  /**
   * Unlock stake in Vault
   */
  async unlockStake(vaultContractId: string, amount: string, partyId: string): Promise<string> {
    const result = await this.exerciseChoice(
      vaultContractId,
      'UnlockStake',
      { amount: amount },
      partyId
    );
    
    const createdEvent = result?.transaction?.events?.find((e: any) => e.created);
    return createdEvent?.created?.contractId || vaultContractId;
  }

  /**
   * Create MatchContract on ledger
   */
  async createMatchContract(params: CreateMatchContractParams): Promise<string> {
    return await this.createContract(
      'MatchContract:MatchContract',
      {
        operator: this.operatorPartyId,
        playerA: params.playerAPartyId,
        playerB: params.playerBPartyId,
        stakeCC: params.stakeCC,
        organizerFeePct: params.organizerFeePct,
        status: 'PENDING',
        winner: null,
        matchId: params.matchId
      },
      [this.operatorPartyId, params.playerAPartyId, params.playerBPartyId]
    );
  }

  /**
   * Settle match and distribute funds
   */
  async settleMatch(params: SettleMatchParams): Promise<string> {
    const result = await this.exerciseChoice(
      params.matchContractId,
      'SettleMatch',
      { winnerParty: params.winnerPartyId },
      this.operatorPartyId
    );
    
    return result?.transactionId || `tx:${uuidv4()}`;
  }

  /**
   * Deposit to vault
   */
  async depositToVault(vaultContractId: string, amount: string, partyId: string): Promise<string> {
    const result = await this.exerciseChoice(
      vaultContractId,
      'Deposit',
      { amount: amount },
      partyId
    );
    
    const createdEvent = result?.transaction?.events?.find((e: any) => e.created);
    return createdEvent?.created?.contractId || vaultContractId;
  }

  /**
   * Withdraw from vault
   */
  async withdrawFromVault(vaultContractId: string, amount: string, partyId: string): Promise<string> {
    const result = await this.exerciseChoice(
      vaultContractId,
      'Withdraw',
      { amount: amount },
      partyId
    );
    
    const createdEvent = result?.transaction?.events?.find((e: any) => e.created);
    return createdEvent?.created?.contractId || vaultContractId;
  }

  /**
   * Upload a DAML package (.dar file) to Canton
   * @param darBuffer Buffer containing the .dar file
   * @returns Package ID
   */
  async uploadPackage(darBuffer: Buffer): Promise<string> {
    this.ensureConnected();
    
    try {
      const FormData = require('form-data');
      const formData = new FormData();
      formData.append('darFile', darBuffer, 'package.dar');

      const response = await this.client.post('/v2/packages/upload', formData, {
        headers: {
          ...formData.getHeaders()
        }
      });

      return response.data.packageId;
    } catch (error: any) {
      console.error('Canton upload package error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Handle Canton-specific errors and convert to user-friendly messages
   */
  private handleCantonError(error: any): Error {
    const errorData = error.response?.data;
    
    if (!errorData) {
      return new Error('Canton Network connection error');
    }

    const code = errorData.code || errorData.error?.code;
    const message = errorData.message || errorData.error?.message || 'Unknown error';

    switch (code) {
      case 'INVALID_ARGUMENT':
        return new Error(`Invalid contract parameters: ${message}`);
      case 'NOT_FOUND':
        return new Error(`Contract or party not found: ${message}`);
      case 'ALREADY_EXISTS':
        return new Error(`Contract or party already exists: ${message}`);
      case 'PERMISSION_DENIED':
        return new Error(`Permission denied: ${message}`);
      case 'FAILED_PRECONDITION':
        return new Error(`Contract precondition failed: ${message}`);
      case 'ABORTED':
        return new Error(`Transaction aborted: ${message}`);
      case 'UNAVAILABLE':
        return new Error('Canton Network temporarily unavailable');
      default:
        return new Error(`Canton error: ${message}`);
    }
  }

  /**
   * Check if Canton JSON Ledger API is reachable
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.get('/docs/openapi');
      return true;
    } catch (error) {
      console.error('Canton health check failed:', error);
      return false;
    }
  }

  /**
   * Ensure client is connected
   */
  private ensureConnected(): void {
    if (!this.connected) {
      throw new Error('Canton client not connected. Call connect() first.');
    }
  }

  /**
   * Get connection status
   */
  isConnected(): boolean {
    return this.connected;
  }
}

// Singleton instance
let cantonClient: CantonLedgerClient | null = null;

export function getCantonClient(): CantonLedgerClient {
  if (!cantonClient) {
    const config: LedgerConfig = {
      host: process.env.CANTON_PARTICIPANT_HOST || 'localhost',
      port: parseInt(process.env.CANTON_PARTICIPANT_PORT || '7575', 10),
      operatorPartyId: process.env.CANTON_OPERATOR_PARTY_ID || 'operator::default',
    };
    
    cantonClient = new CantonLedgerClient(config);
  }
  
  return cantonClient;
}

 * Handles communication with Canton Network via JSON Ledger API
 * 
 * Based on Canton Network documentation:
 * https://docs.digitalasset.com/build/3.5/references/json-ledger-api-overview.html
 */

import axios, { AxiosInstance } from 'axios';
import { v4 as uuidv4 } from 'uuid';

const CANTON_JSON_API_URL = process.env.CANTON_JSON_API_URL || 'http://localhost:7575';
const CANTON_API_TOKEN = process.env.CANTON_API_TOKEN || '';
const CANTON_APPLICATION_ID = process.env.CANTON_APPLICATION_ID || 'uttt-app';

interface CantonCommand {
  create?: {
    templateId: string;
    payload: any;
  };
  exercise?: {
    contractId: string;
    choice: string;
    argument: any;
  };
  exerciseByKey?: {
    templateId: string;
    contractKey: any;
    choice: string;
    argument: any;
  };
}

interface SubmitRequest {
  commands: CantonCommand[];
  actAs: string[];
  commandId: string;
  applicationId: string;
  deduplicationPeriod?: {
    duration: string;
  };
}

interface QueryRequest {
  templateIds: string[];
  query?: any;
}

export interface LedgerConfig {
  host: string;
  port: number;
  operatorPartyId: string;
}

export interface CreateMatchContractParams {
  matchId: string;
  playerAPartyId: string;
  playerBPartyId: string;
  stakeCC: string;
  organizerFeePct: string;
}

export interface SettleMatchParams {
  matchContractId: string;
  winnerPartyId: string;
}

export class CantonLedgerClient {
  private client: AxiosInstance;
  private applicationId: string;
  private operatorPartyId: string;
  private connected: boolean = false;

  constructor(config: LedgerConfig) {
    this.applicationId = CANTON_APPLICATION_ID;
    this.operatorPartyId = config.operatorPartyId;
    
    this.client = axios.create({
      baseURL: CANTON_JSON_API_URL,
      headers: {
        'Content-Type': 'application/json',
        ...(CANTON_API_TOKEN && { 'Authorization': `Bearer ${CANTON_API_TOKEN}` })
      },
      timeout: 30000
    });
  }

  /**
   * Connect to Canton Participant Node
   */
  async connect(): Promise<void> {
    try {
      const isHealthy = await this.healthCheck();
      if (isHealthy) {
        this.connected = true;
        console.log('[Canton] Connected to JSON Ledger API');
      } else {
        throw new Error('Canton health check failed');
      }
    } catch (error) {
      console.error('[Canton] Connection failed:', error);
      throw error;
    }
  }

  /**
   * Disconnect from Canton Participant Node
   */
  async disconnect(): Promise<void> {
    this.connected = false;
    console.log('[Canton] Disconnected');
  }

  /**
   * Create a new contract on the Canton ledger
   * @param template Template ID in format "ModuleName:TemplateName"
   * @param payload Contract payload matching the template structure
   * @param actAs Party ID(s) acting as submitter
   * @returns Contract ID of the created contract
   */
  private async createContract(template: string, payload: any, actAs: string | string[]): Promise<string> {
    this.ensureConnected();
    
    const actAsArray = Array.isArray(actAs) ? actAs : [actAs];
    const commandId = `create-${uuidv4()}`;

    const request: SubmitRequest = {
      commands: [{
        create: {
          templateId: template,
          payload: payload
        }
      }],
      actAs: actAsArray,
      commandId: commandId,
      applicationId: this.applicationId,
      deduplicationPeriod: {
        duration: '60s'
      }
    };

    try {
      const response = await this.client.post('/v2/commands/submit-and-wait', request);
      
      // Extract contract ID from response
      const createdEvent = response.data?.transaction?.events?.find((e: any) => e.created);
      if (!createdEvent?.created?.contractId) {
        throw new Error('No contract ID in response');
      }

      return createdEvent.created.contractId;
    } catch (error: any) {
      console.error('Canton create contract error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Exercise a choice on an existing contract
   * @param contractId Contract ID to exercise choice on
   * @param choice Choice name
   * @param argument Choice argument
   * @param actAs Party ID(s) acting as submitter
   * @returns Exercise result
   */
  private async exerciseChoice(
    contractId: string,
    choice: string,
    argument: any,
    actAs: string | string[]
  ): Promise<any> {
    this.ensureConnected();
    
    const actAsArray = Array.isArray(actAs) ? actAs : [actAs];
    const commandId = `exercise-${uuidv4()}`;

    const request: SubmitRequest = {
      commands: [{
        exercise: {
          contractId: contractId,
          choice: choice,
          argument: argument
        }
      }],
      actAs: actAsArray,
      commandId: commandId,
      applicationId: this.applicationId,
      deduplicationPeriod: {
        duration: '60s'
      }
    };

    try {
      const response = await this.client.post('/v2/commands/submit-and-wait', request);
      return response.data;
    } catch (error: any) {
      console.error('Canton exercise choice error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Exercise a choice by contract key instead of contract ID
   * @param template Template ID
   * @param contractKey Contract key value
   * @param choice Choice name
   * @param argument Choice argument
   * @param actAs Party ID(s) acting as submitter
   * @returns Exercise result
   */
  private async exerciseByKey(
    template: string,
    contractKey: any,
    choice: string,
    argument: any,
    actAs: string | string[]
  ): Promise<any> {
    this.ensureConnected();
    
    const actAsArray = Array.isArray(actAs) ? actAs : [actAs];
    const commandId = `exercise-by-key-${uuidv4()}`;

    const request: SubmitRequest = {
      commands: [{
        exerciseByKey: {
          templateId: template,
          contractKey: contractKey,
          choice: choice,
          argument: argument
        }
      }],
      actAs: actAsArray,
      commandId: commandId,
      applicationId: this.applicationId,
      deduplicationPeriod: {
        duration: '60s'
      }
    };

    try {
      const response = await this.client.post('/v2/commands/submit-and-wait', request);
      return response.data;
    } catch (error: any) {
      console.error('Canton exercise by key error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Query active contracts by template
   * @param template Template ID to query
   * @param query Optional query filter
   * @returns Array of active contracts
   */
  private async queryContracts(template: string, query: any = {}): Promise<any[]> {
    this.ensureConnected();
    
    const request: QueryRequest = {
      templateIds: [template],
      query: query
    };

    try {
      const response = await this.client.post('/v2/query', request);
      return response.data?.contracts || [];
    } catch (error: any) {
      console.error('Canton query error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Allocate a new party on the Canton ledger
   * @param identifierHint Hint for party identifier (e.g., user ID)
   * @param displayName Human-readable display name
   * @returns Allocated party identifier
   */
  async allocateParty(identifierHint: string, displayName: string): Promise<string> {
    this.ensureConnected();
    
    try {
      const response = await this.client.post('/v2/parties/allocate', {
        identifierHint: identifierHint,
        displayName: displayName
      });

      return response.data.identifier;
    } catch (error: any) {
      console.error('Canton allocate party error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Create UserIdentity contract on ledger
   */
  async createUserIdentity(userId: string, partyId: string, publicKey: string): Promise<string> {
    return await this.createContract(
      'UserIdentity:UserIdentity',
      {
        owner: partyId,
        userId: userId,
        publicKey: publicKey
      },
      partyId
    );
  }

  /**
   * Create Vault contract on ledger
   */
  async createVault(partyId: string): Promise<string> {
    return await this.createContract(
      'Vault:Vault',
      {
        owner: partyId,
        availableBalance: '0.0',
        lockedBalance: '0.0'
      },
      partyId
    );
  }

  /**
   * Lock stake in Vault
   */
  async lockStake(vaultContractId: string, amount: string, partyId: string): Promise<string> {
    const result = await this.exerciseChoice(
      vaultContractId,
      'LockStake',
      { amount: amount },
      partyId
    );
    
    // Extract new contract ID from result
    const createdEvent = result?.transaction?.events?.find((e: any) => e.created);
    return createdEvent?.created?.contractId || vaultContractId;
  }

  /**
   * Unlock stake in Vault
   */
  async unlockStake(vaultContractId: string, amount: string, partyId: string): Promise<string> {
    const result = await this.exerciseChoice(
      vaultContractId,
      'UnlockStake',
      { amount: amount },
      partyId
    );
    
    const createdEvent = result?.transaction?.events?.find((e: any) => e.created);
    return createdEvent?.created?.contractId || vaultContractId;
  }

  /**
   * Create MatchContract on ledger
   */
  async createMatchContract(params: CreateMatchContractParams): Promise<string> {
    return await this.createContract(
      'MatchContract:MatchContract',
      {
        operator: this.operatorPartyId,
        playerA: params.playerAPartyId,
        playerB: params.playerBPartyId,
        stakeCC: params.stakeCC,
        organizerFeePct: params.organizerFeePct,
        status: 'PENDING',
        winner: null,
        matchId: params.matchId
      },
      [this.operatorPartyId, params.playerAPartyId, params.playerBPartyId]
    );
  }

  /**
   * Settle match and distribute funds
   */
  async settleMatch(params: SettleMatchParams): Promise<string> {
    const result = await this.exerciseChoice(
      params.matchContractId,
      'SettleMatch',
      { winnerParty: params.winnerPartyId },
      this.operatorPartyId
    );
    
    return result?.transactionId || `tx:${uuidv4()}`;
  }

  /**
   * Deposit to vault
   */
  async depositToVault(vaultContractId: string, amount: string, partyId: string): Promise<string> {
    const result = await this.exerciseChoice(
      vaultContractId,
      'Deposit',
      { amount: amount },
      partyId
    );
    
    const createdEvent = result?.transaction?.events?.find((e: any) => e.created);
    return createdEvent?.created?.contractId || vaultContractId;
  }

  /**
   * Withdraw from vault
   */
  async withdrawFromVault(vaultContractId: string, amount: string, partyId: string): Promise<string> {
    const result = await this.exerciseChoice(
      vaultContractId,
      'Withdraw',
      { amount: amount },
      partyId
    );
    
    const createdEvent = result?.transaction?.events?.find((e: any) => e.created);
    return createdEvent?.created?.contractId || vaultContractId;
  }

  /**
   * Upload a DAML package (.dar file) to Canton
   * @param darBuffer Buffer containing the .dar file
   * @returns Package ID
   */
  async uploadPackage(darBuffer: Buffer): Promise<string> {
    this.ensureConnected();
    
    try {
      const FormData = require('form-data');
      const formData = new FormData();
      formData.append('darFile', darBuffer, 'package.dar');

      const response = await this.client.post('/v2/packages/upload', formData, {
        headers: {
          ...formData.getHeaders()
        }
      });

      return response.data.packageId;
    } catch (error: any) {
      console.error('Canton upload package error:', error.response?.data || error.message);
      throw this.handleCantonError(error);
    }
  }

  /**
   * Handle Canton-specific errors and convert to user-friendly messages
   */
  private handleCantonError(error: any): Error {
    const errorData = error.response?.data;
    
    if (!errorData) {
      return new Error('Canton Network connection error');
    }

    const code = errorData.code || errorData.error?.code;
    const message = errorData.message || errorData.error?.message || 'Unknown error';

    switch (code) {
      case 'INVALID_ARGUMENT':
        return new Error(`Invalid contract parameters: ${message}`);
      case 'NOT_FOUND':
        return new Error(`Contract or party not found: ${message}`);
      case 'ALREADY_EXISTS':
        return new Error(`Contract or party already exists: ${message}`);
      case 'PERMISSION_DENIED':
        return new Error(`Permission denied: ${message}`);
      case 'FAILED_PRECONDITION':
        return new Error(`Contract precondition failed: ${message}`);
      case 'ABORTED':
        return new Error(`Transaction aborted: ${message}`);
      case 'UNAVAILABLE':
        return new Error('Canton Network temporarily unavailable');
      default:
        return new Error(`Canton error: ${message}`);
    }
  }

  /**
   * Check if Canton JSON Ledger API is reachable
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.get('/docs/openapi');
      return true;
    } catch (error) {
      console.error('Canton health check failed:', error);
      return false;
    }
  }

  /**
   * Ensure client is connected
   */
  private ensureConnected(): void {
    if (!this.connected) {
      throw new Error('Canton client not connected. Call connect() first.');
    }
  }

  /**
   * Get connection status
   */
  isConnected(): boolean {
    return this.connected;
  }
}

// Singleton instance
let cantonClient: CantonLedgerClient | null = null;

export function getCantonClient(): CantonLedgerClient {
  if (!cantonClient) {
    const config: LedgerConfig = {
      host: process.env.CANTON_PARTICIPANT_HOST || 'localhost',
      port: parseInt(process.env.CANTON_PARTICIPANT_PORT || '7575', 10),
      operatorPartyId: process.env.CANTON_OPERATOR_PARTY_ID || 'operator::default',
    };
    
    cantonClient = new CantonLedgerClient(config);
  }
  
  return cantonClient;
}
