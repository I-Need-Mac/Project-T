using BFM;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public class StoryManager : SingletonBehaviour<StoryManager>
{
    private Dictionary<string, Dictionary<string, object>> storyLoadTable;
    private Dictionary<string, Dictionary<string, object>> storyTable;
    private Dictionary<string, Dictionary<string, object>> choiceTable;
    private Dictionary<string, Dictionary<string, object>> resourceTable;
    private Dictionary<string, Dictionary<string, object>> endingTable;

    private List<Dictionary<string, object>> outputChoices;
    public string curStoryId { get; set; }
    protected override void Awake()
    {
    }

    public bool isSaveLoad = false;

    public void StoryManagerInit(string storyPath)
    {
        storyLoadTable = CSVReader.Read(storyPath + "/Story_load");
        storyTable = CSVReader.Read(storyPath + "/Story");
        choiceTable = CSVReader.Read(storyPath + "/Choice");
        resourceTable = CSVReader.Read(storyPath + "/Resource");
        endingTable = CSVReader.Read(storyPath + "/Ending");

        PlayUI.Instance.SetStoryName(storyPath);
    }

    public void SetStoryId(string storyId)
    {
        curStoryId = storyId;
    }

    public void StoryUpdate()
    {
        if (curStoryId[0] == 'S') //스토리 진행
        {
            Dictionary<string, object> curStory = storyTable[curStoryId];
            Dictionary<string, object> curStoryLoad = storyLoadTable[curStoryId];
            Dictionary<string, object> curResource = resourceTable[curStoryId];

            string curStoryText = curStory["story"].ToString().Replace("\\c", ",").Replace("\\n", "\n").Replace("\\q", "\"");
            Dictionary<string, object>[] curChoices = GetChoices(curStoryLoad["choice_group_ID"].ToString());
            if (!isSaveLoad)
            {
                StoryVariables.InputConfirmed = false;
                InventoryManager.Instance.ItemChange(curStoryLoad);
            }
            else
            {
                InventoryManager.Instance.SettingMoney();
                isSaveLoad = false;
            }
            outputChoices = new List<Dictionary<string, object>>();

            //불만족 히든 걸러내기
            for (int i = 0; i < curChoices.Length; i++)
            {
                string choiceType = (string)curChoices[i]["Choice_type"];
                if (string.Equals(choiceType, "Hidden"))
                {
                    if (InventoryManager.Instance.IsCondition(curChoices[i]["hidden_Choice_condition_type"].ToString(),
                        curChoices[i]["hidden_Choice_condition_Standard"].ToString(), curChoices[i]["hidden_Choice_condition_value"].ToString()))
                    {
                        outputChoices.Add(curChoices[i]);
                    }
                }
                else
                {
                    outputChoices.Add(curChoices[i]);
                }

            }

            PlayUI.Instance.GenerateStoryPrepare(curResource, curStoryText, outputChoices);
        }
        else //엔딩창 호출
        {
            PlayUI.Instance.SetEnding(endingTable[curStoryId]);
        }
    }

    private Dictionary<string, object>[] GetChoices(string choiceID)
    {
        var choices = new List<Dictionary<string, object>>(4);
        for (int i = 1; i <= 4; i++)
            if (choiceTable.TryGetValue(choiceID + i, out var row)) choices.Add(row);
        return choices.ToArray();
    }

    public void SelectChoice(int btnNum)
    {

        if (outputChoices == null || btnNum < 0 || btnNum >= outputChoices.Count) return;
        bool isCondition1 = InventoryManager.Instance.IsCondition((string)outputChoices[btnNum]["condition1_type"], (string)outputChoices[btnNum]["condition1_standard"], (string)outputChoices[btnNum]["condition1_value"]);
        bool isCondition2 = InventoryManager.Instance.IsCondition((string)outputChoices[btnNum]["condition2_type"], (string)outputChoices[btnNum]["condition2_standard"], (string)outputChoices[btnNum]["condition2_value"]);

        if (isCondition1)
        {
            if (isCondition2)
            {
                curStoryId = ResultDecode(outputChoices[btnNum]["And_result"].ToString());
            }
            else
            {
                curStoryId = ResultDecode(outputChoices[btnNum]["Condition1_result"].ToString());
            }
        }
        else
        {
            if (isCondition2)
            {
                curStoryId = ResultDecode(outputChoices[btnNum]["Condition2_result"].ToString());
            }
            else
            {
                curStoryId = ResultDecode(outputChoices[btnNum]["fail_result"].ToString());
            }
        }

        outputChoices = null;
        StoryUpdate();
    }

    public string ResultDecode(string resultText)
    {
        string[] resultSplit = resultText.Split("_");

        int randomNum = Random.Range(0, 100);

        for (int i = 0; i < resultSplit.Length / 2; i++)
        {
            randomNum -= int.Parse(resultSplit[i * 2 + 1].Substring(1));
            if (randomNum < 0)
            {
                if(resultSplit[i * 2][0] == 'R')
                {
                    return resultSplit[i * 2].Replace("R", "Story_");
                }
                else 
                {
                    return resultSplit[i * 2].Replace("E", "Ending_");
                }
            }
        }
        throw new System.FormatException("잘못된 선택 결과: " + resultText);
    }

}

internal static class StoryVariables
{
    public static readonly Dictionary<string, string> Values = new Dictionary<string, string>();
    public static bool InputConfirmed;
    public static void Clear()
    {
        Values.Clear();
        InputConfirmed = false;
    }

    public static string Key(string id) => id == "이름" ? "name" : id;
    public static readonly System.Text.RegularExpressions.Regex Input = new System.Text.RegularExpressions.Regex(
        @"\{input:([\p{L}_][\p{L}\p{N}_-]{0,63})\|([^{}|\r\n]+)(?:\|([^{}|\r\n]*))?\}");
    public static readonly System.Text.RegularExpressions.Regex Set = new System.Text.RegularExpressions.Regex(
        @"^\{set:([\p{L}_][\p{L}\p{N}_-]{0,63})\|([^{}|\r\n]+)\}");

    public static bool Valid(string input)
    {
        var value = input.Trim().Normalize();
        return value.Length <= 64 && System.Text.RegularExpressions.Regex.IsMatch(value,
            @"^(?=.*[\p{L}\p{N}\p{S}])[^{}<>\p{Cc}]+$");
    }

    // The child only switches forms of address after accepting the greenhouse name.
    // The same corridor can be visited before and after that choice.
    public static string FormatPassage(string text, string storyPath)
    {
        if (storyPath == "theLAB" && text.Contains("신님") &&
            InventoryManager.Instance.GetItemList().TryGetValue("Item_dotori", out var accepted) &&
            accepted.Data.amount > 0)
            text = text.Replace("신님", "{호칭}");
        return Format(text);
    }

    public static string Format(string text, int? quantity = null)
    {
        if (!text.Contains("{")) return text;
        var items = InventoryManager.Instance.GetItemList();
        int total = 0;
        if (!Values.TryGetValue("name", out string name))
            name = SaveLoadManager.Instance.StoryFolder == "theLAB" ? PlayerPrefs.GetString("story.readerName", "도토리") : "";
        bool accepted = items.TryGetValue("Item_dotori", out var flag) && flag.Data.amount > 0;
        var values = new Dictionary<string, string>(Values) {
            ["이름"] = name, ["name"] = name, ["호칭"] = accepted ? name + "님" : "신님"
        };
        foreach (var pair in items)
        {
            var item = pair.Value.Data;
            if (item.isShow && (item.type == 0 || item.type == 1)) total += item.amount;
            if (!values.ContainsKey(pair.Key)) values[pair.Key] = item.amount.ToString();
            values["수량:" + pair.Key] = item.amount.ToString();
        }
        values["수량"] = (quantity ?? total).ToString();
        return System.Text.RegularExpressions.Regex.Replace(text, @"\{([^{}\s]+)\}(\(이\)|\(아/야\))?", match => {
            string key = match.Groups[1].Value;
            if (!values.TryGetValue(key, out string value))
            {
                string id = key.StartsWith("수량:") ? key.Substring(3) : key;
                if (!InventoryManager.Instance.HasDefinition(id)) return match.Value;
                value = "0";
            }
            if (value.Length == 0) return value;
            int last = value[value.Length - 1] - '가';
            bool final = last >= 0 && last <= 11171 && last % 28 != 0;
            var suffix = match.Groups[2].Value;
            if (suffix == "(아/야)") return value + (final ? "아" : "야");
            return value + (suffix == "(이)" && final ? "이" : "");
        });
    }
}
