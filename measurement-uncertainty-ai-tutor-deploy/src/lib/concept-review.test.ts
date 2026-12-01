import { expect, it } from 'vitest';
import { reviewConceptAnswer } from './concept-review';
it('缺少非负定义时明确标记服务端参考，不冒称AI',()=>{const r=reviewConceptAnswer('什么是测量不确定度？','它是一个区间',[]);expect(r.responseOrigin).toBe('server-reviewed-reference');expect(r.answer).toContain('非负参数');expect(r.answer).toContain('非模型自由生成回答');});
it('不允许假称原知识库包含回归内容',()=>{const r=reviewConceptAnswer('A类和B类区别','“08 常见问答、考点和越界策略”另指出回归与方差分析',[]);expect(r.responseOrigin).toBe('server-reviewed-reference');expect(r.answer).toContain('评定方法');});
it('正确概念回答保留，不替换全部模型输出',()=>{expect(reviewConceptAnswer('什么是测量不确定度？','依据已有信息表征分散性的非负参数。',[]).responseOrigin).toBe('model');});
it('真值概率范围捷径不能因提到非负而漏过',()=>{expect(reviewConceptAnswer('什么是测量不确定度？','一般非负，说明真值可能落在结果附近多大范围',[]).responseOrigin).toBe('server-reviewed-reference');});
it('一句话定义和误差不确定度混同也需要复核',()=>{expect(reviewConceptAnswer('用一句话概括测量不确定度','是分散性的参数。',[]).responseOrigin).toBe('server-reviewed-reference');expect(reviewConceptAnswer('误差为零为什么仍有不确定度','不确定度是“关于这个差有多不确定”的描述。',[]).responseOrigin).toBe('server-reviewed-reference');});
