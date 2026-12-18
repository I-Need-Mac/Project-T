using BFM;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.UIElements;
using TMPro;

using Image = UnityEngine.UI.Image;

public class PlayUI : SingletonBehaviour<PlayUI>
{
    private string storyPath;

    private StoryUI storyUi;
    private InventoryUI inventoryUi;
    private PlayingUITK playingUiTK;

    private Dictionary<string, object> curResourseTable;
    private string curStoryText;
    List<Dictionary<string, object>> curChoiceList;

    private float typingSpeed = 0.03f;
    public bool isTypingSkip = false;

    protected override void Awake()
    {
        storyUi = GetComponentInChildren<StoryUI>();
        inventoryUi = GetComponentInChildren<InventoryUI>();
        playingUiTK = GetComponentInChildren<PlayingUITK>();
    }
        // Start is called before the first frame update
    void Start()
    {
        OffInventoryUI();
        //Instantiate(ResourcesManager.Load<GameObject>(GAMEOVER_UI_PATH + "TextContent"), storyUi.scrollRect.content);
    }

    public void SetEnding(Dictionary<string, object> ending)
    {
        playingUiTK.EndingSetting(ending);
    }

    public void SetTimer(int timer)
    {
        playingUiTK.TimerSetting(timer);
    }

    public void SetStoryName(string storyPath)
    {
        this.storyPath = storyPath;
    }

    #region 스토리 조절
    public void GenerateStoryPrepare(Dictionary<string, object> resourseTable, string storyText, List<Dictionary<string, object>> ChoiceList)
    {
        curResourseTable = resourseTable;
        var set = StoryVariables.Set.Match(storyText);
        if (set.Success)
        {
            StoryVariables.Values[StoryVariables.Key(set.Groups[1].Value)] = set.Groups[2].Value.Trim();
            storyText = storyText.Substring(set.Length).TrimStart();
        }
        curStoryText = storyText;
        curChoiceList = ChoiceList;

        playingUiTK.StoryStateSetting();

        LayoutRebuilder.ForceRebuildLayoutImmediate(storyUi.scrollRect.content);

        storyUi.ScrollToBottomSlowly();
    }
    public void SetMoney(string money)
    {
        playingUiTK._money_1.text = playingUiTK._money_2.text = money;
    }
    public void GenerateStory()
    {
        if (!string.Equals(curResourseTable["BGM"].ToString(), ""))
        {
            SoundManager.Instance.Play(Define.SOUND_PATH + storyPath + "/" + curResourseTable["BGM"].ToString(), Define.Sound.Bgm);
            SoundManager.Instance.SetCurentBGM(Define.SOUND_PATH + storyPath + "/" + curResourseTable["BGM"].ToString());
        }
        if (!string.Equals(curResourseTable["Voice"].ToString(), ""))
        {
            SoundManager.Instance.Play(Define.SOUND_PATH + storyPath + "/" + curResourseTable["Voice"].ToString(), Define.Sound.Voice);
        }
        if (!string.Equals(curResourseTable["SFX"].ToString(), ""))
        {
            string effect = curResourseTable["SFX"].ToString();
            string folder = effect.StartsWith("fx_") ? "Shared" : storyPath;
            SoundManager.Instance.Play(Define.SOUND_PATH + folder + "/" + effect, Define.Sound.SFX);
        }
        if (!string.Equals(curResourseTable["Illustration"].ToString(), ""))
        {
            //일러스트 처리
            ImageContent imageInstance = Instantiate(ResourcesManager.Load<GameObject>(Define.UI_PATH + "ImageContent"), storyUi.scrollRect.content).GetComponent<ImageContent>();
            Sprite imageSprite = ImageLoader.Instance.LoadLocalImageToSprite(curResourseTable["Illustration"].ToString());

            imageInstance.image.sprite = imageSprite;

            float imageRatio = imageSprite.rect.height / imageSprite.rect.width;

            Vector2 sizeDeltaTemp = imageInstance.rectTransform.sizeDelta;

            sizeDeltaTemp.y = sizeDeltaTemp.x * imageRatio;

            imageInstance.rectTransform.sizeDelta = sizeDeltaTemp;

            LayoutRebuilder.ForceRebuildLayoutImmediate(storyUi.scrollRect.content);
        }
        if (!string.Equals(curResourseTable["Toast"].ToString(), ""))
        {
            //Toast 처리
            StartCoroutine(playingUiTK.PopToast(curResourseTable["Toast"].ToString()));
        }

        TextContent textInstance = Instantiate(ResourcesManager.Load<GameObject>(Define.UI_PATH + "TextContent"), storyUi.scrollRect.content).GetComponent<TextContent>();
        
        StartCoroutine(StartTyping(textInstance));
    }

    public IEnumerator StartTyping(TextContent textInstance) //타이핑 IEnumerator
    {
        var input = StoryVariables.Input.Match(curStoryText);
        string text = input.Success ? curStoryText.Substring(0, input.Index) : curStoryText;
        text = StoryVariables.FormatPassage(text, storyPath);
        yield return TypeFrom(textInstance, text, 0);
        if (input.Success)
        {
            var id = StoryVariables.Key(input.Groups[1].Value);
            if (!StoryVariables.InputConfirmed)
            {
                if (!StoryVariables.Values.TryGetValue(id, out string initial)) initial = input.Groups[3].Value;
                LayoutRebuilder.ForceRebuildLayoutImmediate(storyUi.scrollRect.content);
                storyUi.scrollRect.verticalNormalizedPosition = 0;
                playingUiTK.AskVariable(input.Groups[2].Value, initial, value => {
                    StoryVariables.Values[id] = value;
                    StoryVariables.InputConfirmed = true;
                    SaveLoadManager.Instance.SaveData();
                });
                yield return new WaitUntil(() => StoryVariables.InputConfirmed);
            }
            var after = StoryVariables.FormatPassage(curStoryText.Substring(input.Index + input.Length), storyPath);
            yield return TypeFrom(textInstance, text + after, text.Length);
        }
        playingUiTK.ChoiceSetting(curChoiceList);
    }

    private IEnumerator TypeFrom(TextContent textInstance, string text, int start)
    {
        isTypingSkip = false;
        for (int i = start; i <= text.Length && !isTypingSkip; i++)
        {
            textInstance.TextMeshProUGUI.text = text.Substring(0, i);
            yield return new WaitForSeconds(typingSpeed);
        }
        textInstance.TextMeshProUGUI.text = text;
        textInstance.rectTransform.sizeDelta = new Vector2(textInstance.rectTransform.sizeDelta.x, textInstance.TextMeshProUGUI.preferredHeight);

        LayoutRebuilder.ForceRebuildLayoutImmediate(storyUi.scrollRect.content);
    }
    #endregion

    #region 인벤토리 조절
    
    public void OnInventoryUI()
    {
        Dictionary<string, Item> itemList = InventoryManager.Instance.GetItemList();

        foreach (KeyValuePair<string, Item> entry in itemList)
        {
            if (entry.Value.Data.type == 0 && entry.Value.Data.isShow == true && entry.Value.Data.amount != 0)
            {
                ItemContent itemInstance = Instantiate(ResourcesManager.Load<GameObject>(Define.UI_PATH + "ItemContent"), inventoryUi.scrollRect.content).GetComponent<ItemContent>();
                itemInstance.itemName.text = StoryVariables.Format(entry.Value.Data.itemname, entry.Value.Data.amount);
                if (!string.Equals(entry.Value.Data.imagePath, ""))
                {
                    itemInstance.itemImage.sprite = ImageLoader.Instance.LoadLocalImageToSprite(entry.Value.Data.imagePath);
                }
                itemInstance.itemAmountImage.gameObject.SetActive(false);
            }
            else if (entry.Value.Data.type == 1 && entry.Value.Data.isShow == true && entry.Value.Data.amount != 0)
            {
                ItemContent itemInstance = Instantiate(ResourcesManager.Load<GameObject>(Define.UI_PATH + "ItemContent"), inventoryUi.scrollRect.content).GetComponent<ItemContent>();
                itemInstance.itemName.text = StoryVariables.Format(entry.Value.Data.itemname, entry.Value.Data.amount);
                if (!string.Equals(entry.Value.Data.imagePath, ""))
                {
                    itemInstance.itemImage.sprite = ImageLoader.Instance.LoadLocalImageToSprite(entry.Value.Data.imagePath);
                }
                itemInstance.itemAmount.text = entry.Value.Data.amount + "개";
                itemInstance.itemAmountImage.gameObject.SetActive(true);
            }
        }

        inventoryUi.gameObject.SetActive(true);
    }


    public void OffInventoryUI()
    {
        inventoryUi.gameObject.SetActive(false);

        foreach (Transform child in inventoryUi.scrollRect.content.transform)
        {
            Destroy(child.gameObject);
        }
    }

    #endregion

}
