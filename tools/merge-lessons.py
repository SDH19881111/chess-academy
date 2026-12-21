# gemini/good-L*.json(검증 통과분)을 content/lessons.json 하나로 합친다
import json, sys
levels = [
    {"id": "L1", "name": "입문", "desc": "말 움직임을 막 배운 사람"},
    {"id": "L2", "name": "초급", "desc": "한 판을 끝까지 둘 수 있는 사람"},
    {"id": "L3", "name": "중급", "desc": "기본 전술을 아는 사람"},
    {"id": "L4", "name": "고급", "desc": "계획을 세워 두고 싶은 사람"},
]
lessons = []
for L in ["L1", "L2", "L3", "L4"]:
    d = json.load(open(f"gemini/good-{L}.json", encoding="utf-8"))
    for l in d["lessons"]:
        l["level"] = L
        if l["puzzles"]:
            lessons.append(l)
json.dump({"levels": levels, "lessons": lessons}, open("content/lessons.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(lessons), sum(len(l["puzzles"]) for l in lessons))
