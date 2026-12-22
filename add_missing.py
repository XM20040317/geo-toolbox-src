# -*- coding: utf-8 -*-
"""补齐世界地图缺失的 40 个国家/地区到 country-data.json 与 country-data.js"""
import json, sys
sys.stdout.reconfigure(encoding='utf-8')

# id: (中文名, 首都, alpha2, 英文名)
MISSING = {
 "010":("南极洲","—","AQ","Antarctica"),
 "084":("伯利兹","贝尔莫潘","BZ","Belize"),
 "204":("贝宁","波多诺伏","BJ","Benin"),
 "070":("波黑","萨拉热窝","BA","Bosnia & Herz."),
 "072":("博茨瓦纳","哈博罗内","BW","Botswana"),
 "854":("布基纳法索","瓦加杜古","BF","Burkina Faso"),
 "120":("喀麦隆","雅温得","CM","Cameroon"),
 "140":("中非","班吉","CF","Central African Rep."),
 "148":("乍得","恩贾梅纳","TD","Chad"),
 "384":("科特迪瓦","亚穆苏克罗","CI","Côte d'Ivoire"),
 "222":("萨尔瓦多","圣萨尔瓦多","SV","El Salvador"),
 "226":("赤道几内亚","马拉博","GQ","Eq. Guinea"),
 "232":("厄立特里亚","阿斯马拉","ER","Eritrea"),
 "238":("福克兰群岛(英)","斯坦利","FK","Falkland Is."),
 "260":("法属南部领地","—","TF","Fr. S. Antarctic Lands"),
 "266":("加蓬","利伯维尔","GA","Gabon"),
 "270":("冈比亚","班珠尔","GM","Gambia"),
 "324":("几内亚","科纳克里","GN","Guinea"),
 "624":("几内亚比绍","比绍","GW","Guinea-Bissau"),
 "328":("圭亚那","乔治敦","GY","Guyana"),
 "340":("洪都拉斯","特古西加尔巴","HN","Honduras"),
 "426":("莱索托","马塞卢","LS","Lesotho"),
 "430":("利比里亚","蒙罗维亚","LR","Liberia"),
 "454":("马拉维","利隆圭","MW","Malawi"),
 "466":("马里","巴马科","ML","Mali"),
 "478":("毛里塔尼亚","努瓦克肖特","MR","Mauritania"),
 "499":("黑山","波德戈里察","ME","Montenegro"),
 "508":("莫桑比克","马普托","MZ","Mozambique"),
 "558":("尼加拉瓜","马那瓜","NI","Nicaragua"),
 "275":("巴勒斯坦","拉姆安拉","PS","Palestine"),
 "694":("塞拉利昂","弗里敦","SL","Sierra Leone"),
 "090":("所罗门群岛","霍尼亚拉","SB","Solomon Is."),
 "626":("东帝汶","帝力","TL","Timor-Leste"),
 "768":("多哥","洛美","TG","Togo"),
 "780":("特立尼达和多巴哥","西班牙港","TT","Trinidad & Tobago"),
 "548":("瓦努阿图","维拉港","VU","Vanuatu"),
 "732":("西撒哈拉","阿尤恩","EH","W. Sahara"),
 "894":("赞比亚","卢萨卡","ZM","Zambia"),
 "716":("津巴布韦","哈拉雷","ZW","Zimbabwe"),
 "748":("史瓦帝尼","姆巴巴内","SZ","eSwatini"),
}

def load_js(src):
    start = src.index('const COUNTRIES')
    eq = src.index('=', start)
    end = src.rstrip().rindex(';')
    return eval('(' + src[eq + 1:end] + ')')

# 更新 country-data.json
with open('public/content/geography/world-countries/country-data.json', encoding='utf-8') as f:
    cd = json.load(f)
added = 0
for cid, (n, c, a2, en) in MISSING.items():
    if cid not in cd:
        cd[cid] = {"n": n, "c": c, "a2": a2, "en": en}
        added += 1
with open('public/content/geography/world-countries/country-data.json', 'w', encoding='utf-8') as f:
    json.dump(cd, f, ensure_ascii=False, separators=(',', ':'))

# 同步更新 country-data.js（保持源码一致）
with open('../country-data.js', encoding='utf-8') as f:
    js = f.read()
jsdata = load_js(js)
for cid, (n, c, a2, en) in MISSING.items():
    jsdata[cid] = {"n": n, "c": c, "a2": a2, "en": en}
with open('../country-data.js', 'w', encoding='utf-8') as f:
    f.write("// 世界地图：国家中文数据\n")
    f.write("const COUNTRIES = {\n")
    for cid in sorted(jsdata, key=lambda x: int(x)):
        d = jsdata[cid]
        f.write(f'  "{cid}": {{n:"{d["n"]}", c:"{d["c"]}", a2:"{d["a2"]}", en:"{d["en"]}"}},\n')
    f.write("};\n")

print('新增国家数:', added)
print('国家数据总数(JSON):', len(cd))
