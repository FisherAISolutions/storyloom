export type PremiumMediaKind = 'narration' | 'video';
export type PremiumJobRequest = {
  jobId: string;
  kind: PremiumMediaKind;
  sourcePath?: string;
  text?: string;
  durationSeconds?: number;
  model: string;
};
export type PremiumJobResult = {
  providerJobId: string;
  status: 'pending' | 'completed';
  estimatedCostCents: number;
  mediaBytes?: Uint8Array;
  mimeType?: string;
};
export interface PremiumMediaProvider {
  readonly key: string;
  readonly kind: PremiumMediaKind;
  submit(request: PremiumJobRequest): Promise<PremiumJobResult>;
  cancel(providerJobId: string): Promise<void>;
}

export class MockPremiumMediaProvider implements PremiumMediaProvider {
  readonly key='mock';
  constructor(readonly kind:PremiumMediaKind){}
  async submit(request:PremiumJobRequest):Promise<PremiumJobResult>{
    return {providerJobId:`mock:${request.jobId}`,status:'completed',estimatedCostCents:0,mediaBytes:new Uint8Array(),mimeType:this.kind==='video'?'video/mp4':'audio/mpeg'};
  }
  async cancel(_providerJobId:string):Promise<void>{/* Synthetic jobs have no external side effect. */}
}

export function selectPremiumProvider(providers:PremiumMediaProvider[],kind:PremiumMediaKind,approvedKeys:string[]){
  const provider=providers.find((candidate)=>candidate.kind===kind&&approvedKeys.includes(candidate.key));
  if(!provider)throw new Error('PREMIUM_PROVIDER_UNAVAILABLE');
  return provider;
}

export function boundedClipDuration(narrationDurationSeconds:number,minSeconds=5,maxSeconds=10){
  if(!Number.isFinite(narrationDurationSeconds)||narrationDurationSeconds<=0)throw new Error('INVALID_NARRATION_DURATION');
  return Math.min(maxSeconds,Math.max(minSeconds,Math.ceil(narrationDurationSeconds)));
}
