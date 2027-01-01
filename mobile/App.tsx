import React, {useEffect, useRef, useState} from 'react';
import {Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar,
  StyleSheet, Text, TextInput, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {compare, requestCoach, type Coaching, type Report} from './match';
import skills from './skills.json';

const navy = '#132946', blue = '#145BC8';
function Button({title, onPress, disabled=false, subtle=false}: {
  title:string; onPress:()=>void; disabled?:boolean; subtle?:boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled}
    onPress={onPress} style={({pressed})=>[s.button, subtle && s.light, (pressed||disabled) && s.dim]}>
    <Text style={[s.buttonText,subtle && s.link]}>{title}</Text>
  </Pressable>;
}

function Coach({report}:{report:Report}) {
  const [answer,setAnswer] = useState<Coaching>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const current = useRef<AbortController|null>(null);
  useEffect(()=>()=>{ current.current?.abort(); current.current=null; },[]);
  async function generate() {
    if(current.current) return;
    const controller = new AbortController();
    current.current=controller;
    const timer=setTimeout(()=>controller.abort(),70000);
    setBusy(true);
    setError(false);
    try {
      const result=await requestCoach(report,controller.signal);
      if(current.current===controller) setAnswer(result);
    } catch {
      if(current.current===controller) setError(true);
    } finally {
      clearTimeout(timer);
      if(current.current===controller){current.current=null;setBusy(false);}
    }
  }
  return <View style={s.card}>
    <Text style={s.title}>AI coach</Text>
    <Text style={s.copy}>Requesting feedback sends the skill names above to ResumeLab and its AI provider. Your documents stay on this device.</Text>
    {answer ? <>
      <Text style={s.copy}>{answer.summary}</Text>
      <Text style={s.title}>Suggested changes</Text>
      {answer.actions.map((item,i)=><Text style={s.copy} key={i}>• {item}</Text>)}
      <Text style={s.title}>Interview practice</Text>
      {answer.questions.map((item,i)=><Text style={s.copy} key={i}>{i+1}. {item}</Text>)}
    </> : <Button title={busy?'Getting feedback…':error?'Try again':'Get feedback online'}
        onPress={generate} disabled={busy}/>}
    {error && <Text accessibilityRole="alert" style={s.copy}>Couldn’t reach the coach. Check your connection or retry later. Your local results are still available.</Text>}
  </View>;
}

function Chips({names,missing=false}:{names:string[];missing?:boolean}) {
  return <View style={s.row}>{names.length ? names.map(name=>
    <Text key={name} style={[s.chip, missing && s.missing]}>{name}</Text>
  ):<Text style={s.copy}>None</Text>}</View>;
}

export default function App(){
  const [resume,setResume]=useState('');
  const [job,setJob]=useState('');
  const [report,setReport]=useState<Report|null>(null);
  const scroll=useRef<React.ComponentRef<typeof ScrollView>>(null);
  function display(value:Report|null){
    Keyboard.dismiss();
    scroll.current?.scrollTo({y:0,animated:false});
    setReport(value);
  }
  function reset(){setResume('');setJob('');display(null);}
  return <SafeAreaProvider><SafeAreaView style={s.screen}>
    <StatusBar barStyle="dark-content"/>
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS==='ios'?'padding':undefined}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        <View style={s.header}>
          <Text style={s.logo}>Resume<Text style={s.link}>Lab</Text></Text>
          <Button subtle title="Clear" onPress={reset}/>
        </View>
        {report ? <>
          <View style={s.scoreCard}>
            <Text style={s.white}>KEYWORD COVERAGE</Text>
            <Text style={s.score}>{report.score===null?'N/A':report.score+'%'}</Text>
            <Text style={s.white}>{report.total ?
              report.matched.length+' of '+report.total+' supported job skills mentioned' :
              'No supported skills found. Try adding the job requirements.'}</Text>
          </View>
          <Button subtle title="Edit inputs" onPress={()=>display(null)}/>
          {report.total>0 && <>
            <View style={s.card}>
              <Text style={s.title}>Matched</Text><Chips names={report.matched}/>
              <Text style={s.title}>Not mentioned</Text><Chips names={report.missing} missing/>
              <Text style={s.copy}>Coverage counts keywords. It cannot measure proficiency or predict hiring decisions.</Text>
            </View>
            <Coach report={report}/>
          </>}
        </> : <>
          <Text style={s.heading}>How well does your resume fit the job?</Text>
          <Text style={s.copy}>Paste both texts to check skills offline. No account needed.</Text>
          <View style={s.card}>
            <Text style={s.title}>Your resume</Text>
            <TextInput accessibilityLabel="Resume text" multiline maxLength={60000} style={s.input}
              value={resume} onChangeText={setResume} placeholderTextColor="#52647E"
              placeholder="Paste resume text" autoCorrect={false}/>
            <Text style={s.title}>Job description</Text>
            <TextInput accessibilityLabel="Job description" multiline maxLength={20000} style={s.input}
              value={job} onChangeText={setJob} placeholderTextColor="#52647E"
              placeholder="Paste role requirements" autoCorrect={false}/>
            <Button title="Compare skills" disabled={!resume.trim()||!job.trim()}
              onPress={()=>display(compare(resume,job,skills))}/>
            {!resume && !job && <Button subtle title="Try an example" onPress={()=>{
              setResume('Built a Python API with FastAPI and SQL.');
              setJob('React, Python, FastAPI and SQL.');
            }}/>}
          </View>
        </>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView></SafeAreaProvider>;
}

const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:'#F3F7FD'},
  content:{padding:20,gap:16,maxWidth:680,width:'100%',alignSelf:'center',paddingBottom:48},
  header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  logo:{fontSize:24,fontWeight:'800',color:navy,letterSpacing:-1},
  heading:{fontSize:32,fontWeight:'700',letterSpacing:-1,color:navy},
  title:{fontSize:17,fontWeight:'700',color:navy},
  copy:{color:'#435775',fontSize:16,lineHeight:23},
  card:{padding:18,gap:14,borderRadius:22,backgroundColor:'white'},
  input:{height:126,borderRadius:12,borderColor:'#CEDAED',borderWidth:1,padding:12,
    fontSize:16,textAlignVertical:'top',color:navy,backgroundColor:'#F8FAFF'},
  button:{paddingVertical:14,paddingHorizontal:16,backgroundColor:blue,borderRadius:12},
  buttonText:{textAlign:'center',color:'white',fontWeight:'700',fontSize:16},
  light:{backgroundColor:'#E3EEFF'},link:{color:blue},dim:{opacity:0.48},
  scoreCard:{backgroundColor:blue,borderRadius:22,padding:24,gap:8},
  score:{fontSize:54,fontWeight:'800',color:'white'},white:{fontSize:15,color:'white'},
  row:{flexDirection:'row',flexWrap:'wrap',gap:8},
  chip:{backgroundColor:'#DFF6ED',color:'#05644E',paddingVertical:6,paddingHorizontal:12,borderRadius:16,fontWeight:'600'},
  missing:{backgroundColor:'#FFEEE1',color:'#983C13'},
});
