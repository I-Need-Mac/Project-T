using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using System.Runtime.Serialization.Formatters.Binary;
using System.IO;
using BFM;

[System.Serializable] // 직렬화 해야 한 줄로 데이터들이 나열되어 저장 장치에 읽고 쓰기가 쉬워진다.
public class SaveData
{
    public string saveId;
    [System.Runtime.Serialization.OptionalField] public List<string> variableIds;
    [System.Runtime.Serialization.OptionalField] public List<string> variableValues;
    [System.Runtime.Serialization.OptionalField] public bool inputConfirmed;

    // 인벤토리 세이브.
    public List<string> saveInvenItemid = new List<string>();
    public List<int> saveInvenItemAmount = new List<int>();

    public string saveBGM;

    // 설정 값 세이브
    
}
public class SaveLoadManager : SingleTon<SaveLoadManager>
{

    private SaveData saveData = new SaveData();

    private readonly string directory = Path.Combine(Application.persistentDataPath, "SAVE");
    public string StoryFolder { get; private set; }
    public string SelectedTitle => StoryFolder == "Test" ? "기존 테스트 저장" : StoryFolder == "theLAB" ? "the LAB" : "RYTA";
    private string SavePath => Path.Combine(directory, StoryFolder == "Test" ? "SaveFile.save" : StoryFolder + ".json");
    public bool HasLegacySave => File.Exists(Path.Combine(directory, "SaveFile.save"));

    public SaveLoadManager()
    {
        Directory.CreateDirectory(directory);
        SelectStory(PlayerPrefs.GetString("story.title", HasLegacySave ? "기존 테스트 저장" : "RYTA"));
    }

    public void SelectStory(string title)
    {
        StoryFolder = title == "the LAB" ? "theLAB" : title == "기존 테스트 저장" && HasLegacySave ? "Test" : "RYTA";
        PlayerPrefs.SetString("story.title", SelectedTitle);
    }

    private void WriteSave()
    {
        string temporary = SavePath + ".tmp";
        if (StoryFolder == "Test")
        {
            using (var stream = File.Create(temporary)) new BinaryFormatter().Serialize(stream, saveData);
        }
        else File.WriteAllText(temporary, JsonUtility.ToJson(saveData));
        if (File.Exists(SavePath)) File.Replace(temporary, SavePath, null);
        else File.Move(temporary, SavePath);
    }

    public void SaveData()
    {
        if (StoryManager.Instance.curStoryId == null || !StoryManager.Instance.curStoryId.StartsWith("Story_")) return;
        saveData.saveId = StoryManager.Instance.curStoryId;
        saveData.variableIds = new List<string>(StoryVariables.Values.Keys);
        saveData.variableValues = new List<string>(StoryVariables.Values.Values);
        saveData.inputConfirmed = StoryVariables.InputConfirmed;

        saveData.saveInvenItemid = new List<string>();
        saveData.saveInvenItemAmount = new List<int>();

        Dictionary<string, Item> itemList = InventoryManager.Instance.GetItemList();
        foreach (var entry in itemList)
        {
                saveData.saveInvenItemid.Add(entry.Key);
                saveData.saveInvenItemAmount.Add(entry.Value.Data.amount);
        }

        saveData.saveBGM = SoundManager.Instance.GetCurentBGM();

        WriteSave();

    }

    public void LoadData()
    {
        if (File.Exists(SavePath))
        {
            // 전체 읽어오기
            if (StoryFolder == "Test")
            {
                using (var stream = File.OpenRead(SavePath)) saveData = (SaveData)new BinaryFormatter().Deserialize(stream);
            }
            else saveData = JsonUtility.FromJson<SaveData>(File.ReadAllText(SavePath));

            StoryManager.Instance.curStoryId = saveData.saveId;
            StoryVariables.Clear();
            if (saveData.variableIds != null && saveData.variableValues != null)
                for (int i = 0; i < System.Math.Min(saveData.variableIds.Count, saveData.variableValues.Count); i++)
                    StoryVariables.Values[saveData.variableIds[i]] = saveData.variableValues[i];
            StoryVariables.InputConfirmed = saveData.inputConfirmed;


            // 인벤토리 로드
            for (int i = 0; i < saveData.saveInvenItemid.Count; i++)
                InventoryManager.Instance.LoadItemList(saveData.saveInvenItemid[i], saveData.saveInvenItemAmount[i]);

            SoundManager.Instance.Play(saveData.saveBGM, Define.Sound.Bgm);
            SoundManager.Instance.SetCurentBGM(saveData.saveBGM);

        }
    }
    
    public bool IsSaveData()
    {
        return File.Exists(SavePath);
    }
    public void ResetData()
    {
        if (File.Exists(SavePath))
        {
            File.Delete(SavePath);
        }
    }

    public bool cheatData(string storyID)
    {
        if (!CSVReader.Read(StoryFolder + "/Story").ContainsKey(storyID)) return false;
        saveData = new SaveData { saveId = storyID };

        saveData.saveInvenItemid = new List<string>();
        saveData.saveInvenItemAmount = new List<int>();

        saveData.saveBGM = null;

        // 최종 전체 저장

        WriteSave();
        return true;

    }
}
