using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UIElements;

using Button = UnityEngine.UIElements.Button;

public class PlayingUITK : MonoBehaviour
{

    public VisualElement _bottomList;
    public VisualElement _handleContainer;
    public VisualElement _buttonList;

    public VisualElement _sidemenuBtn;
    public VisualElement _sidemenuBg;
    public VisualElement _sidemenu;
    public VisualElement _sidemenuCloseBtn;

    public VisualElement _settingBtn;

    public VisualElement _inventoryBtn;
    public VisualElement _inventoryContainer;
    public VisualElement _inventoryCloseBtn;

    public Label _toast;
    public Label _money_1;
    public Label _money_2;

    public Label _saveTimer;

    public Button _saveAndQuitBtn;

    public VisualElement[] _line = new VisualElement[4];
    public VisualElement[] _choiceArea = new VisualElement[4];
    public Button[] _choiceBtn = new Button[4];

    // 엔딩 화면 구성 요소
    public VisualElement _endingBG;
    public VisualElement _endingIcon;

    public Label _endingMainText;
    public Label _endingSubText;

    public VisualElement _goodendContainer;
    public Button[] _goodendBtn = new Button[3];
    public VisualElement _badendContainer;
    public Button[] _badendBtn = new Button[4];

    private void Awake()
    {
        var root = GetComponent<UIDocument>().rootVisualElement;

        _bottomList = root.Q<VisualElement>("bottom-list");
        _handleContainer = root.Q<VisualElement>("handle-container");
        _buttonList = root.Q<VisualElement>("button-list");

        _line[1] = root.Q<VisualElement>("line-1");
        _line[2] = root.Q<VisualElement>("line-2");
        _line[3] = root.Q<VisualElement>("line-3");

        _choiceArea[0] = root.Q<VisualElement>("choice-area-0");
        _choiceArea[1] = root.Q<VisualElement>("choice-area-1");
        _choiceArea[2] = root.Q<VisualElement>("choice-area-2");
        _choiceArea[3] = root.Q<VisualElement>("choice-area-3");

        _choiceBtn[0] = root.Q<Button>("choice-0");
        _choiceBtn[1] = root.Q<Button>("choice-1");
        _choiceBtn[2] = root.Q<Button>("choice-2");
        _choiceBtn[3] = root.Q<Button>("choice-3");

        _sidemenuBtn = root.Q<VisualElement>("sidemenu-btn");
        _sidemenuBg = root.Q<VisualElement>("menu-background");
        _sidemenu = root.Q<VisualElement>("sidemenu");
        _sidemenuCloseBtn = root.Q<VisualElement>("sidemenu-close");

        _settingBtn = root.Q<VisualElement>("settingBtn");

        _inventoryBtn = root.Q<VisualElement>("inventory-btn");
        _inventoryContainer = root.Q<VisualElement>("inventory-container");
        _inventoryCloseBtn = root.Q<VisualElement>("inventory-close-btn");

        _toast = root.Q<Label>("toast");
        _money_1 = root.Q<Label>("money_1");
        _money_2 = root.Q<Label>("money_2");

        _saveTimer = root.Q<Label>("saveTimer");

        _saveAndQuitBtn = root.Q<Button>("saveAndQuitBtn");

        // 엔딩 화면 구성 요소
        _endingBG = root.Q<VisualElement>("ending-bg");
        _endingIcon = root.Q<VisualElement>("ending-icon");

        _endingMainText = root.Q<Label>("ending-main-text");
        _endingSubText = root.Q<Label>("ending-sub-text");

        _goodendContainer = root.Q<VisualElement>("goodend-container");

        _goodendBtn[0] = root.Q<Button>("goodend-btn-1");
        _goodendBtn[1] = root.Q<Button>("goodend-btn-2");
        _goodendBtn[2] = root.Q<Button>("goodend-btn-3");

        _badendContainer = root.Q<VisualElement>("badend-container");

        _badendBtn[0] = root.Q<Button>("badend-btn-1");
        _badendBtn[1] = root.Q<Button>("badend-btn-2");
        _badendBtn[2] = root.Q<Button>("badend-btn-3");

        _handleContainer.RegisterCallback<ClickEvent>(OnOffBottom);

        _sidemenuBtn.RegisterCallback<ClickEvent>(OnSideMenu);
        _sidemenuCloseBtn.RegisterCallback<ClickEvent>(OffSideMenu);

        _settingBtn.RegisterCallback<ClickEvent>(OpenSetting);
        _inventoryBtn.RegisterCallback<ClickEvent>(OnInventoryMenu);
        _inventoryCloseBtn.RegisterCallback<ClickEvent>(OffInventoryMenu);

        _saveAndQuitBtn.RegisterCallback<ClickEvent>(SaveAndQuit);

        // 엔딩 화면 버튼
        _goodendBtn[0].RegisterCallback<ClickEvent>(GotoNewStart);
        _goodendBtn[1].RegisterCallback<ClickEvent>(GotoTitle);
        _goodendBtn[2].RegisterCallback<ClickEvent>(GotoTitle);

        _badendBtn[0].RegisterCallback<ClickEvent>(GotoLastSave);
        _badendBtn[1].text = "메인화면으로";
        _badendBtn[1].RegisterCallback<ClickEvent>(GotoTitle);
        _badendBtn[2].RegisterCallback<ClickEvent>(GotoNewStart);
    }

    // 엔딩 화면 버튼 요소
    public void GotoNewStart(ClickEvent evt)
    {
        SaveLoadManager.Instance.ResetData();
        LoadManager.LoadScene("Playing");
    }
    public void GotoLastSave(ClickEvent evt)
    {
        LoadManager.LoadScene("Playing");
    }
    public void GotoTitle(ClickEvent evt)
    {
        SaveLoadManager.Instance.ResetData();
        LoadManager.LoadScene("Title");
    }
    public void EndingSetting(Dictionary<string, object> ending)
    {
        _endingMainText.text = StoryVariables.Format(ending["ending_text"].ToString());
        _endingSubText.text = StoryVariables.Format(ending["ending_description"].ToString().Replace("\\n", "\n").Replace("\\c", ",").Replace("\\q", "\""));

        string path = ending["ending_BG"].ToString();
        if (!string.Equals(path, ""))
        {
            _endingBG.style.backgroundImage = new StyleBackground(ImageLoader.Instance.LoadLocalImageToSprite(ending["ending_BG"].ToString()));
        }
        if (int.Parse(ending["ending_type"].ToString()) == 0)//bad ending
        {
            _endingIcon.RemoveFromClassList("goodend-trigger");
            _goodendContainer.style.display = DisplayStyle.None;
            _badendContainer.style.display = DisplayStyle.Flex;
        }
        else
        {
            _endingIcon.AddToClassList("goodend-trigger");
            _goodendContainer.style.display = DisplayStyle.Flex;
            _badendContainer.style.display = DisplayStyle.None;
        }

        _endingBG.AddToClassList("Scenepopup");
    }

    public void AskVariable(string question, string initial, System.Action<string> onSaved)
    {
        var overlay = new VisualElement();
        overlay.style.position = Position.Absolute;
        overlay.style.left = overlay.style.right = overlay.style.bottom = 0;
        overlay.style.paddingTop = 18;
        overlay.style.paddingBottom = 24;
        overlay.style.backgroundColor = new Color(0.98f, 0.97f, 0.94f);
        overlay.style.alignItems = Align.Center;
        overlay.style.justifyContent = Justify.Center;
        overlay.AddToClassList("textsetting");
        var title = new Label(question);
        var input = new TextField { maxLength = 64, value = initial };
        input.style.width = Length.Percent(80);
        input.style.height = 44;
        var save = new Button { text = "계속" };
        save.style.height = 44;
        save.style.width = input.style.width;
        save.SetEnabled(StoryVariables.Valid(input.value));
        input.RegisterValueChangedCallback(evt => save.SetEnabled(StoryVariables.Valid(evt.newValue)));
        save.clicked += () => {
            if (!StoryVariables.Valid(input.value)) return;
            var value = input.value.Trim().Normalize();
            overlay.RemoveFromHierarchy();
            onSaved(value);
        };
        overlay.Add(title);
        overlay.Add(input);
        overlay.Add(save);
        GetComponent<UIDocument>().rootVisualElement.Add(overlay);
    }

    public void OpenSetting(ClickEvent evt)
    {
        Instantiate(ResourcesManager.Load<GameObject>(Define.UI_PATH + "SettingUI"));
    }


    public void TimerSetting(int timer)
    {
        _saveTimer.text = timer.ToString() + "초전..";
    }

    public IEnumerator PopToast(string toastmessage)
    {
        _toast.text = StoryVariables.Format(toastmessage);
        _toast.RemoveFromClassList("toastsetting--pop");
        yield return new WaitForSeconds(0.4f);
        _toast.AddToClassList("toastsetting--pop");
    }

    public void SaveAndQuit(ClickEvent evt)
    {
        SaveLoadManager.Instance.SaveData();
        LoadManager.LoadScene("Title");
    }

    public void OnOffBottom(ClickEvent evt)
    {
        _bottomList.ToggleInClassList("bottomlist--up");
    }

    public void OnSideMenu(ClickEvent evt)
    {
        _sidemenuBg.AddToClassList("container--open");
        _sidemenu.AddToClassList("sidemenu--open");
    }

    public void OffSideMenu(ClickEvent evt)
    {
        _sidemenuBg.RemoveFromClassList("container--open");
        _sidemenu.RemoveFromClassList("sidemenu--open");
    }
    public void OnInventoryMenu(ClickEvent evt)
    {
        _inventoryContainer.AddToClassList("itemcontainer--open");
        PlayUI.Instance.OnInventoryUI();
    }

    public void OffInventoryMenu(ClickEvent evt)
    {
        _inventoryContainer.RemoveFromClassList("itemcontainer--open");
        PlayUI.Instance.OffInventoryUI();
    }


    #region 선택지 관리
    public void StoryStateSetting()
    {
        _bottomList.style.display = DisplayStyle.None;
        _bottomList.RemoveFromClassList("bottomlist--up");
    }
    public void ChoiceStateSetting()
    {
        _bottomList.style.display = DisplayStyle.Flex;
        _bottomList.AddToClassList("bottomlist--up");
    }

    public void SelectChoice1(ClickEvent evt)
    {
        StoryManager.Instance.SelectChoice(0);
    }
    public void SelectChoice2(ClickEvent evt)
    {
        StoryManager.Instance.SelectChoice(1);
    }
    public void SelectChoice3(ClickEvent evt)
    {
        StoryManager.Instance.SelectChoice(2);
    }
    public void SelectChoice4(ClickEvent evt)
    {
        StoryManager.Instance.SelectChoice(3);
    }

    public void ChoiceSetting(List<Dictionary<string, object>> choices) //선택지 관리
    {
        //모든 버튼 끄기
        for (int i = 0; i < 4; i++)
        {
            if (i == 0)
            {
                _choiceArea[i].style.display = DisplayStyle.None;
            }
            else
            {
                _line[i].style.display = DisplayStyle.None;
                _choiceArea[i].style.display = DisplayStyle.None;
            }
        }

        int choiceCount = 0;

        foreach (Dictionary<string, object> choice in choices)
        {
            //딤드 처리
            string choiceType = choice["Choice_type"].ToString();
            if (string.Equals(choiceType, "Dimmed"))
            {
                if (InventoryManager.Instance.IsCondition(choice["hidden_Choice_condition_type"].ToString(),
                    choice["hidden_Choice_condition_Standard"].ToString(), choice["hidden_Choice_condition_value"].ToString()))
                {
                    SelectChoiceInt(choiceCount);
                    _choiceBtn[choiceCount].RemoveFromClassList("btn-choice-dimmed");
                }
                else
                {
                    UnSelectChoiceInt(choiceCount);
                    _choiceBtn[choiceCount].AddToClassList("btn-choice-dimmed");
                }
            }
            else
            {
                SelectChoiceInt(choiceCount);
                _choiceBtn[choiceCount].RemoveFromClassList("btn-choice-dimmed");
            }

            //글자 넣기
            _choiceBtn[choiceCount].text = StoryVariables.Format(choice["choice_text_ID"].ToString().Replace("\\c", ",").Replace("\\n", "\n").Replace("\\q", "\""));

            //버튼 켜기 + 라인 포함
            if (choiceCount == 0)
            {
                _choiceArea[choiceCount].style.display = DisplayStyle.Flex;
            }
            else
            {
                _line[choiceCount].style.display = DisplayStyle.Flex;
                _choiceArea[choiceCount].style.display = DisplayStyle.Flex;
            }

            choiceCount++;
        }

        ChoiceStateSetting();
    }

    public void SelectChoiceInt(int i)
    {
        switch (i)
        {
            case 0:
                _choiceBtn[0].RegisterCallback<ClickEvent>(SelectChoice1);
                break;
            case 1:
                _choiceBtn[1].RegisterCallback<ClickEvent>(SelectChoice2);
                break;
            case 2:
                _choiceBtn[2].RegisterCallback<ClickEvent>(SelectChoice3);
                break;
            case 3:
                _choiceBtn[3].RegisterCallback<ClickEvent>(SelectChoice4);
                break;
        }
    }

    public void UnSelectChoiceInt(int i)
    {
        switch (i)
        {
            case 0:
                _choiceBtn[0].UnregisterCallback<ClickEvent>(SelectChoice1);
                break;
            case 1:
                _choiceBtn[1].UnregisterCallback<ClickEvent>(SelectChoice2);
                break;
            case 2:
                _choiceBtn[2].UnregisterCallback<ClickEvent>(SelectChoice3);
                break;
            case 3:
                _choiceBtn[3].UnregisterCallback<ClickEvent>(SelectChoice4);
                break;
        }
    }
    #endregion

}
