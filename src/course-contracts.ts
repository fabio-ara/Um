import {z} from 'zod';
import {id,revision,anchorSchema} from './contracts.ts';

const text=z.string().trim().min(1).max(20000),title=text.max(500);
export const courseBlockSchema=z.discriminatedUnion('type',[
 z.strictObject({type:z.literal('text'),text}),
 z.strictObject({type:z.literal('callout'),text,title:title.optional()}),
 z.strictObject({type:z.literal('list'),items:z.array(text).min(1).max(100),ordered:z.boolean().default(false)}),
 z.strictObject({type:z.literal('table'),headers:z.array(title).min(1).max(20),rows:z.array(z.array(text).max(20)).max(200),caption:title.optional()}),
 z.strictObject({type:z.literal('code'),code:z.string().min(1).max(30000),language:title.optional()}),
 z.strictObject({type:z.literal('image'),url:z.url().max(2000),alt:text,caption:title.optional()}),
 z.strictObject({type:z.literal('diagram'),url:z.url().max(2000),alt:text,caption:title.optional()}),
 z.strictObject({type:z.literal('math'),expression:text,description:text}),
]);
export const courseActivitySchema=z.strictObject({id,revision,knowledgeId:id,kind:z.enum(['application','recall']),prompt:text,options:z.array(z.strictObject({id:title,text,feedback:text})).min(2).max(8),correctOptionId:title});
export const courseScreenSchema=z.strictObject({id,topicId:id,title,learningRevision:revision.default(1),blocks:z.array(courseBlockSchema).max(40),knowledgeIds:z.array(id).min(1).max(30),references:z.array(anchorSchema).max(50),activity:courseActivitySchema.optional(),reviewActivity:courseActivitySchema.optional()});
export const coursePlanSchema=z.strictObject({topics:z.array(z.strictObject({id,title,screenIds:z.array(id).min(1).max(1000)})).min(1).max(100),requirements:z.array(z.strictObject({id,description:text,screenIds:z.array(id).min(1).max(1000)})).min(1).max(500),prerequisites:z.array(z.strictObject({description:text,evidence:text})).max(100).default([])});
export const courseMetadataSchema=z.strictObject({contest:title,role:title,discipline:title,notice:title,noticeVersion:title,board:title.optional(),sourceIds:z.array(id).min(1).max(100)});
export type CourseScreen=z.infer<typeof courseScreenSchema>;
export type CoursePlan=z.infer<typeof coursePlanSchema>;
export type CourseBlock=z.infer<typeof courseBlockSchema>;
export type CourseActivity=z.infer<typeof courseActivitySchema>;
export type CoursePackage={format:'um-course/2';courseId:string;profileId:string;revision:number;title:string;metadata:z.infer<typeof courseMetadataSchema>;plan:CoursePlan;screens:CourseScreen[];screenHashes:Record<string,string>;sourceRevisions:Record<string,number>;offlineAllowed:boolean};
