import {z} from 'zod';
import {id,revision,anchorSchema} from './contracts.ts';
import {discourseActivitySchema} from './discourse-policy.ts';

const text=z.string().trim().min(1).max(20000),title=text.max(500);
export const courseBlockSchema=z.discriminatedUnion('type',[
 z.strictObject({type:z.literal('text'),text}),
 z.strictObject({type:z.literal('callout'),text,title:title.optional()}),
 z.strictObject({type:z.literal('concept'),term:title,definition:text,conditions:text.optional()}),
 z.strictObject({type:z.literal('list'),items:z.array(text).min(1).max(100),ordered:z.boolean().default(false)}),
 z.strictObject({type:z.literal('table'),headers:z.array(title).min(1).max(20),rows:z.array(z.array(text).max(20)).max(200),caption:title.optional()}),
 z.strictObject({type:z.literal('code'),code:z.string().min(1).max(30000),language:title.optional()}),
 z.strictObject({type:z.literal('image'),url:z.url().max(2000),alt:text,caption:title.optional()}),
 z.strictObject({type:z.literal('diagram'),url:z.url().max(2000),alt:text,caption:title.optional()}),
 z.strictObject({type:z.literal('math'),expression:text,description:text}),
]);
export const courseActivitySchema=z.strictObject({id,revision,knowledgeId:id,kind:z.enum(['application','recall']),prompt:text,options:z.array(z.strictObject({id:title,text,feedback:text})).min(2).max(8),selection:z.enum(['single','multiple']).optional(),grading:z.literal('exact-set').optional(),correctOptionId:title.optional(),correctOptionIds:z.array(title).min(1).max(8).optional()}).superRefine((q,ctx)=>{
 const multiple=q.selection==='multiple';
 if(multiple?(!q.correctOptionIds||q.correctOptionId!==undefined||q.grading!=='exact-set'):(q.correctOptionId===undefined||q.correctOptionIds!==undefined||q.grading!==undefined))ctx.addIssue({code:'custom',message:'Escolha única exige correctOptionId; múltipla exige correctOptionIds e grading exact-set.'});
});
export const retrievalVariantSchema=courseActivitySchema.safeExtend({kind:z.literal('recall'),prerequisiteScreenIds:z.array(id).max(100)});
export const courseScreenSchema=z.strictObject({id,topicId:id,title,learningRevision:revision.default(1),blocks:z.array(courseBlockSchema).max(40),knowledgeIds:z.array(id).min(1).max(30),references:z.array(anchorSchema).max(50),activity:courseActivitySchema.optional(),discourse:discourseActivitySchema.optional(),reviewActivity:courseActivitySchema.optional(),retrievalVariants:z.array(retrievalVariantSchema).max(20).optional()});
export const learningBlockSchema=z.strictObject({id,topicId:id,title,screenIds:z.array(id).min(1).max(1000),knowledgeIds:z.array(id).min(1).max(100),prerequisiteBlockIds:z.array(id).max(100)});
export const retrievalPolicySchema=z.strictObject({version:revision,distance:z.number().int().min(1).max(1000),maxAtPoint:z.number().int().min(1).max(10)});
export const coursePlanSchema=z.strictObject({topics:z.array(z.strictObject({id,title,screenIds:z.array(id).min(1).max(1000)})).min(1).max(100),requirements:z.array(z.strictObject({id,description:text,screenIds:z.array(id).min(1).max(1000)})).min(1).max(500),prerequisites:z.array(z.strictObject({description:text,evidence:text})).max(100).default([]),curriculumVersionId:id.optional(),learningBlocks:z.array(learningBlockSchema).min(1).max(500).optional(),retrievalPolicy:retrievalPolicySchema.optional()});
export const courseMetadataSchema=z.strictObject({purpose:z.enum(['contest','personal_integration']).default('contest'),contest:title.or(z.literal('')).default(''),role:title.or(z.literal('')).default(''),discipline:title,notice:title.or(z.literal('')).default(''),noticeVersion:title.or(z.literal('')).default(''),goal:text.optional(),board:title.optional(),sourceIds:z.array(id).min(1).max(100)}).superRefine((m,ctx)=>{
 if(m.purpose==='contest'&&[m.contest,m.role,m.notice,m.noticeVersion].some(s=>!s))ctx.addIssue({code:'custom',message:'Curso de concurso exige cargo, edital e versão confirmados.'});
 if(m.purpose==='personal_integration'&&(!m.goal||m.contest||m.role||m.notice||m.noticeVersion))ctx.addIssue({code:'custom',message:'Integração pessoal exige finalidade própria, sem concurso ou edital fictício.'});
});
export type CourseScreen=z.infer<typeof courseScreenSchema>;
export type CoursePlan=z.infer<typeof coursePlanSchema>;
export type CourseBlock=z.infer<typeof courseBlockSchema>;
export type CourseActivity=z.infer<typeof courseActivitySchema>;
export type CoursePackage={memoryPlan?:{revision:number;hash:string;context:{itemId:string;revision:number}[];records:{id:string;kind:string;revision:number;hash:string}[]};format:'um-course/2';courseId:string;profileId:string;revision:number;editionId?:string;editionOrdinal?:number;editionTitle?:string;editionScope?:'complete'|'focused';contextManifest?:{id:string;revision:number}[];title:string;metadata:z.infer<typeof courseMetadataSchema>;plan:CoursePlan;screens:CourseScreen[];screenHashes:Record<string,string>;sourceRevisions:Record<string,number>;offlineAllowed:boolean};
